import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const profile = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, profile), 'utf8');
const readme = read('../README.md');
const config = JSON.parse(read('config.json'));
const names = [
  'header', 'about', 'stack', 'stats', 'languages', 'streak', 'projects',
  'project-1', 'project-2', 'project-3', 'project-4',
  'link-1', 'link-2', 'link-3', 'link-4', 'footer',
];
const pictures = readme.match(/<picture\b[^>]*>[\s\S]*?<\/picture>/gi) ?? [];
const sample = /datos\s+de\s+(?:muestra|ejemplo)|sample\s+data/i;
const active = /<\s*(?:script|iframe|object|embed|foreignObject)\b|\son\w+\s*=|javascript\s*:/i;

function attribute(tag, name) {
  return tag?.match(new RegExp('\\s' + name + '\\s*=\\s*(["\'])(.*?)\\1', 'is'))?.[2]?.trim();
}

function cardPath(path) {
  return path?.replace(/^\.\//, '').replace(/\?.*$/, '');
}

function checkPicture(name) {
  const picture = pictures.find(html => html.includes('/' + name + '-dark.svg'));
  const img = picture?.match(/<img\b[^>]*>/i)?.[0];
  assert.ok(attribute(img, 'alt'), 'Falta alt en ' + name);
  const fallback = cardPath(attribute(img, 'src'));
  const sources = picture.match(/<source\b[^>]*>/gi) ?? [];
  const base = 'profile/cards/' + name;
  assert.ok([base + '-light.svg', base + '-dark.svg'].includes(fallback), 'Imagen inválida en ' + name);
  assert.ok(sources.length, 'Falta una variante en ' + name);
  for (const theme of ['light', 'dark']) {
    const media = new RegExp('prefers-color-scheme\\s*:\\s*' + theme, 'i');
    const source = sources.find(tag => media.test(attribute(tag, 'media')));
    const path = source ? cardPath(attribute(source, 'srcset')) : fallback;
    assert.ok(path === base + '-' + theme + '.svg', 'Variante incorrecta en ' + name + ' ' + theme);
  }
}

test('el README cambia de tema sin perder las alternativas de texto', () => {
  assert.ok(!active.test(readme), 'Contenido activo en el README');
  assert.equal(pictures.length, names.length);
  assert.equal(readme.match(/<img\b/gi)?.length, names.length);
  names.forEach(checkPicture);
});

test('los ocho enlaces apuntan a los proyectos y contactos configurados', () => {
  const projects = config.projects.map(p => 'https://github.com/' + config.username + '/' + p.name);
  const expected = [...projects, ...config.links.map(link => link[2])];
  const html = [...readme.matchAll(/<a\b[^>]*>/gi)].map(([tag]) => attribute(tag, 'href'));
  const markdown = [...readme.matchAll(/\]\(([^)]+)\)/g)].map(match => match[1]);
  const links = [...html, ...markdown];
  assert.equal(links.length, expected.length);
  assert.ok(links.every(url => /^(?:https:\/\/|mailto:)/i.test(url) && expected.includes(url)));
  assert.equal(new Set(links).size, expected.length);
});

function checkResources(svg, file) {
  assert.ok(!active.test(svg), 'Contenido activo en ' + file);
  assert.ok(!/<!(?:DOCTYPE|ENTITY)|<\?xml-stylesheet|@import\b/i.test(svg), file);
  assert.ok(/@font-face\b/i.test(svg), 'Falta la fuente en ' + file);
  let embedded = false;
  for (const [, path] of svg.matchAll(/url\(\s*['"]?([^\s'")]+)/gi)) {
    if (path.startsWith('#')) continue;
    assert.ok(/^data:[^,]*woff2[^,]*;base64,/i.test(path), 'Recurso externo en ' + file);
    const font = Buffer.from(path.split(',')[1], 'base64');
    assert.equal(font.toString('ascii', 0, 4), 'wOF2', file);
    embedded = true;
  }
  assert.ok(embedded, 'Falta WOFF2 en ' + file);
  for (const [, path] of svg.matchAll(/\b(?:href|src)\s*=\s*["']([^"']*)/gi)) {
    assert.ok(path.startsWith('#'), 'Referencia externa en ' + file);
  }
}

function card(name, theme) {
  const file = 'cards/' + name + '-' + theme + '.svg';
  const svg = read(file);
  const root = svg.match(/<svg\b[^>]*>/i)?.[0];
  const box = attribute(root, 'viewBox');
  assert.ok(box && !/\b(?:NaN|Infinity|undefined)\b/.test(svg), 'SVG inválido en ' + file);
  if (/@keyframes/i.test(svg)) assert.ok(/prefers-reduced-motion/i.test(svg), 'Movimiento sin adaptar en ' + file);
  checkResources(svg, file);
  return { svg, box };
}

test('las variantes son autónomas, tienen las mismas dimensiones y usan temas distintos', () => {
  const files = readdirSync(new URL('cards/', profile)).filter(file => file.endsWith('.svg'));
  assert.equal(files.length, names.length * 2);
  for (const name of names) {
    const dark = card(name, 'dark');
    const light = card(name, 'light');
    assert.equal(dark.box, light.box, name);
    assert.ok(dark.svg !== light.svg, 'Variantes idénticas en ' + name);
  }
});

test('la publicación con datos reales no incluye cifras de muestra', () => {
  if (!existsSync(new URL('data/github.json', profile))) return;
  const data = JSON.parse(read('data/github.json'));
  assert.ok(!sample.test(readme), 'Hay datos de muestra en el README');
  for (const theme of ['light', 'dark']) {
    for (const name of ['stats', 'languages', 'streak']) {
      const svg = read('cards/' + name + '-' + theme + '.svg');
      assert.ok(!sample.test(svg), 'Datos de muestra en ' + name);
      const numbers = [...svg.matchAll(/>\s*([\d.,]+)\s*</g)].map(m => Number(m[1].replace(/\D/g, '')));
      if (name === 'stats') assert.ok(numbers.includes(data.commits), 'Commits desactualizados');
      if (name === 'streak') assert.ok(numbers.includes(data.total), 'Contribuciones desactualizadas');
    }
  }
});
