import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { header, portrait } from './header.mjs';
import { about, stack, projects, project, button, footer } from './cards.mjs';
import { stats, languages, streak } from './metrics.mjs';
import { themes, draw, txt, escape } from './svg.mjs';

const dir = new URL('./cards/', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, import.meta.url), 'utf8'));
const profile = await json('./config.json');
const pixels = await portrait(profile.avatar);
const data = await json('./data/github.json').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  if (process.env.GITHUB_ACTIONS) throw new Error('No hay datos de GitHub para publicar.');
  console.warn('Vista previa con datos de muestra. Usa npm run fetch para cargar tus datos.');
  return null;
});

function metric(c, build) {
  if (data) return build(c, data);
  const sample = { commits: 0, prs: 0, issues: 0, stars: 0, repos: 0, languages: {}, days: [], total: 0 };
  const card = build(c, sample);
  const label = txt(card.width - 26, 48, 'Datos de muestra', 17, c.accent, 'text-anchor="end"');
  return { ...card, body: card.body + label, alt: 'Datos de muestra. ' + card.alt };
}

function cards(c) {
  const items = {
    header: header(c, profile, pixels), about: about(c, profile), stack: stack(c, profile),
    stats: metric(c, stats), languages: metric(c, languages), streak: metric(c, streak),
    projects: projects(c, profile),
  };
  profile.projects.forEach((info, i) => {
    const href = `https://github.com/${encodeURIComponent(profile.username)}/${encodeURIComponent(info.name)}`;
    items[`project-${i + 1}`] = { ...project(c, info, i), href };
  });
  profile.links.forEach((link, i) => {
    items[`link-${i + 1}`] = { ...button(c, link, i), href: link[2] };
  });
  return { ...items, footer: footer(c) };
}

function image(name, { alt, href }, width) {
  const src = `./profile/cards/${name}`;
  const source = `<source media="(prefers-color-scheme: dark)" srcset="${src}-dark.svg">`;
  const img = `<img src="${src}-light.svg" width="${width}%" alt="${escape(alt)}">`;
  const picture = `<picture>${source}${img}</picture>`;
  if (!href) return picture;
  if (!/^(https:\/\/|mailto:)[^\s<>"]+$/i.test(href)) throw new Error('Enlace de perfil inválido.');
  return `<a href="${escape(href)}">${picture}</a>`;
}

function readme(items) {
  const rows = [
    ['header'], ['about'], ['stack'], ['stats', 'languages'], ['streak'], ['projects'],
    ['project-1', 'project-2'], ['project-3', 'project-4'],
    ['link-1', 'link-2', 'link-3', 'link-4'], ['footer'],
  ];
  return rows.map(names => {
    const width = { 1: 100, 2: 49, 4: 23 }[names.length];
    const pictures = names.map(name => image(name, items[name], width));
    return `<p align="center">\n  ${pictures.join('\n  ')}\n</p>`;
  }).join('\n\n') + '\n';
}

await mkdir(dir, { recursive: true });
for (const [theme, palette] of Object.entries(themes)) {
  const items = cards(palette);
  for (const [name, card] of Object.entries(items)) {
    await writeFile(new URL(`${name}-${theme}.svg`, dir), await draw(palette, card));
  }
  if (theme === 'dark') await writeFile(new URL('../README.md', import.meta.url), readme(items));
}
