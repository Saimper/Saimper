import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const languageFields = `
  pageInfo { hasNextPage endCursor }
  edges { size node { name } }
`;

const profileQuery = `
  query Profile($login: String!, $after: String, $first: Boolean!) {
    user(login: $login) {
      followers @include(if: $first) { totalCount }
      contributionsCollection @include(if: $first) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date contributionCount } }
        }
      }
      repositories(first: 50, after: $after, ownerAffiliations: [OWNER], privacy: PUBLIC) {
        totalCount
        pageInfo { hasNextPage endCursor }
        nodes {
          id isFork stargazerCount
          languages(first: 100) { ${languageFields} }
        }
      }
    }
  }
`;

const languagesQuery = `
  query Languages($id: ID!, $after: String!) {
    node(id: $id) {
      ... on Repository {
        languages(first: 100, after: $after) { ${languageFields} }
      }
    }
  }
`;

async function graphql(token, query, variables, request) {
  const response = await request('https://api.github.com/graphql', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'github-profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw new Error(`GitHub HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length || !data) throw new Error('Respuesta incompleta de GitHub');
  return data;
}

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Métrica inválida');
  return value;
}

function metrics({ contributionsCollection: activity, followers, repositories }) {
  const calendar = activity.contributionCalendar;
  const days = calendar.weeks.flatMap(week => week.contributionDays)
    .map(({ date, contributionCount }) => ({ date, count: count(contributionCount) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!days.length) throw new Error('Calendario vacío');
  return {
    commits: count(activity.totalCommitContributions),
    prs: count(activity.totalPullRequestContributions),
    issues: count(activity.totalIssueContributions),
    stars: 0,
    repos: count(repositories.totalCount),
    followers: count(followers.totalCount),
    languages: {},
    days,
    total: count(calendar.totalContributions),
  };
}

async function* pages(connection, next) {
  while (true) {
    yield connection;
    const { hasNextPage, endCursor } = connection.pageInfo;
    if (!hasNextPage) return;
    if (!endCursor) throw new Error('Paginación incompleta');
    connection = await next(endCursor);
  }
}

async function addLanguages(repo, languages, run) {
  const next = async after => (await run(languagesQuery, { id: repo.id, after })).node.languages;
  for await (const { edges } of pages(repo.languages, next)) {
    for (const { size, node } of edges) {
      languages.set(node.name, (languages.get(node.name) ?? 0) + count(size));
    }
  }
}

export async function collect(login, token, request = fetch) {
  const run = (query, variables) => graphql(token, query, variables, request);
  const profile = async after => (await run(profileQuery, { login, after, first: !after })).user;
  const user = await profile(null);
  const result = metrics(user);
  const languages = new Map();
  const next = async after => (await profile(after)).repositories;
  for await (const { nodes } of pages(user.repositories, next)) {
    for (const repo of nodes) {
      result.stars += count(repo.stargazerCount);
      if (!repo.isFork) await addLanguages(repo, languages, run);
    }
  }
  result.languages = Object.fromEntries(languages);
  return result;
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('Sin GITHUB_TOKEN. Se conservan los datos locales si existen.');
    return;
  }
  const config = new URL('./config.json', import.meta.url);
  const { username } = JSON.parse(await readFile(config, 'utf8'));
  const data = await collect(username, token);
  const directory = new URL('./data/', import.meta.url);
  const temp = new URL(`github-${process.pid}.tmp`, directory);
  await mkdir(directory, { recursive: true });
  await writeFile(temp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, new URL('github.json', directory));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(() => {
    console.error('No se pudieron actualizar las métricas de GitHub. Se conserva la versión anterior.');
    process.exitCode = 1;
  });
}
