import assert from 'node:assert/strict';
import test from 'node:test';
import { collect } from '../fetch.mjs';

const page = (endCursor = null) => ({ hasNextPage: Boolean(endCursor), endCursor });
const language = (name, size) => ({ node: { name }, size });
const calendar = {
  totalContributions: 9,
  weeks: [{
    contributionDays: [
      { date: '2026-01-02', contributionCount: 4 },
      { date: '2026-01-01', contributionCount: 5 },
    ],
  }],
};

const user = {
  followers: { totalCount: 12 },
  contributionsCollection: {
    totalCommitContributions: 6,
    totalPullRequestContributions: 1,
    totalIssueContributions: 2,
    contributionCalendar: calendar,
  },
  repositories: {
    totalCount: 3,
    pageInfo: page('repos'),
    nodes: [
      { isFork: true, stargazerCount: 1, languages: { edges: [language('CSS', 9000)] } },
      { isFork: false, stargazerCount: 2, id: 'a',
        languages: { pageInfo: page('langs'), edges: [language('PHP', 42)] } },
    ],
  },
};

const secondPage = {
  repositories: {
    pageInfo: page(),
    nodes: [{ isFork: false, stargazerCount: 4,
      languages: { pageInfo: page(), edges: [language('PHP', 8)] } }],
  },
};

function mockRequest(_, { body }) {
  const { query, variables } = JSON.parse(body);
  if (variables.id) {
    assert.deepEqual(variables, { id: 'a', after: 'langs' });
    const languages = { pageInfo: page(), edges: [language('HTML', 66)] };
    return Response.json({ data: { node: { languages } } });
  }
  assert.match(query, /ownerAffiliations: \[OWNER\], privacy: PUBLIC/);
  assert.equal(variables.login, 'octocat');
  assert.equal(variables.after, variables.first ? null : 'repos');
  return Response.json({ data: { user: variables.first ? user : secondPage } });
}

test('agrega todas las páginas, excluye lenguajes de forks y devuelve solo métricas', async () => {
  const data = await collect('octocat', undefined, mockRequest);
  assert.deepEqual(data, {
    commits: 6, prs: 1, issues: 2, stars: 7, repos: 3, followers: 12,
    languages: { PHP: 50, HTML: 66 },
    days: [{ date: '2026-01-01', count: 5 }, { date: '2026-01-02', count: 4 }],
    total: 9,
  });
});

test('rechaza respuestas parciales sin propagar mensajes de la API', async () => {
  const partial = () => Response.json({ data: { user }, errors: [{ message: 'detalle interno' }] });
  await assert.rejects(collect('octocat', undefined, partial), { message: 'Respuesta incompleta de GitHub' });
  const denied = () => new Response('detalle interno', { status: 403 });
  await assert.rejects(collect('octocat', undefined, denied), { message: 'GitHub HTTP 403' });
});
