import { createHash } from 'node:crypto';
import * as logos from 'simple-icons';
import { anim, group, heading, rect, txt } from './svg.mjs';

const middle = 'text-anchor="middle"';
const right = 'text-anchor="end"';
const paths = {
  Web: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2Q3 12 12 22Q21 12 12 2Z',
  Linkedin: 'M3 3h18v18H3zM7.5 11v6M7.5 7.5v.1M11.5 17v-6m0 2a3 3 0 0 1 6 0v4',
  Mail: 'M2 5h20v14H2zM2 6l10 8L22 6',
  Pest: 'M8 2h8m-6 0v7L3 20q0 2 2 2h14q2 0 2-2L14 9V2M7 14h10',
  Phpstan: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10l2 2 4-4',
  Book: 'M4 18V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0 0 4h14v-4M9 3v15',
  Arrow: 'M6 18 18 6M7 6h11v11',
};

function icon(c, id, x, y, size) {
  const logo = logos['si' + id];
  const colors = { Github: c.fg, Pest: '#EE5099', Phpstan: '#498AE2', Book: c.accent, Arrow: c.muted };
  if (c.bg === '#FBF3EC') Object.assign(colors, { Javascript: c.fg, Linux: c.fg, N8n: '#C53166' });
  const color = colors[id] ?? (logo ? '#' + logo.hex : c.fg);
  const path = logo ? `<path fill="${color}" d="${logo.path}"/>` :
    `<path fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="${paths[id]}"/>`;
  return group(path, `transform="translate(${x} ${y}) scale(${size / 24})"`);
}

function logLine(c, [message, date], i) {
  const hash = createHash('sha1').update(message).digest('hex').slice(0, 7);
  const y = 98 + i * 46;
  const ref = i ? '' : txt(189, y + 7, '(HEAD → main)', 18, c.accent);
  const dot = rect(49, y - 7, 14, 14, i ? c.accent : c.bg, 3, `stroke="${c.accent}" stroke-width="3"`);
  const row = txt(91, y + 7, hash, 18, c.muted) + ref +
    txt(i ? 189 : 350, y + 7, message, 20, c.fg) + txt(1237, y + 7, date, 17, c.muted, right);
  return group(dot + row, anim('reveal', .24 * i));
}

export function about(c, { about }) {
  const branch = rect(54, 98, 4, 46 * (about.length - 1), c.accent, 2, anim('branch', 0));
  const body = heading(c, 'sobre mí', 'git log --graph') + branch +
    about.map((entry, i) => logLine(c, entry, i)).join('');
  const css = `.branch{transform-origin:top;animation-name:branch}
  @keyframes branch{0%,100%{transform:scaleY(0)}11%,96%{transform:scaleY(1)}}`;
  const alt = about.map(([message, date]) => `${message} (${date})`).join('. ');
  return { width: 1280, height: 104 + 46 * about.length, body, css, alt };
}

export function stack(c, { stack }) {
  const tiles = stack.map(([name, id], i) => {
    const x = 40 + (i % 8) * 151, y = 76 + Math.floor(i / 8) * 147;
    const tile = rect(x, y, 139, 135, c.tile, 15, `stroke="${c.border}"`);
    const label = txt(x + 69.5, y + 109, name, name.length >= 11 ? 16 : 18, c.fg, middle);
    return group(tile + icon(c, id, x + 47, y + 28, 45) + label, anim('flip', .095 * i));
  });
  const body = heading(c, 'stack', `ls ~/stack | wc -l → ${tiles.length}`) + tiles.join('');
  const alt = stack.map(([name]) => name).join(', ');
  return { width: 1280, height: 100 + Math.ceil(tiles.length / 8) * 147, body, alt };
}

export function projects(c, { username }) {
  const body = heading(c, 'proyectos', 'gh repo list ' + username + ' --visibility public');
  return { width: 1280, height: 82, body: group(body, anim('reveal', 0)), alt: 'Proyectos públicos' };
}

function description(c, text) {
  const lines = [''];
  for (const word of text.split(' ')) {
    if (lines.at(-1).length + word.length > 43) lines.push(word);
    else lines[lines.length - 1] += (lines.at(-1) ? ' ' : '') + word;
  }
  if (lines.length > 3) throw new Error('Acorta la descripción del proyecto.');
  return lines.map((line, i) => txt(37, 107 + 31 * i, line, 21, c.fg)).join('');
}

function topics(c, tags) {
  let x = 165;
  return tags.map(tag => {
    const width = 26 + tag.length * 10.8;
    const content = rect(x, 192, width, 36, c.tile, 8, `stroke="${c.border}"`) +
      txt(x + width / 2, 216, tag, 18, c.muted, middle);
    x += width + 10;
    return content;
  }).join('');
}

export function project(c, { name, language, tags, description: text }, index) {
  const color = language === 'PHP' ? '#868BCC' : '#E86C29';
  const title = icon(c, 'Book', 36, 32, 27) + txt(80, 55, name, 26, c.fg, 'font-weight="700"') +
    icon(c, 'Arrow', 566, 32, 28);
  const meta = `<circle cx="46" cy="210" r="8" fill="${color}"/>` +
    txt(65, 217, language, 20, c.fg) + topics(c, tags);
  const body = [title, description(c, text), meta].map((part, i) =>
    group(part, anim('reveal', index * .13 + i * .19))).join('');
  return { width: 630, height: 264, body, alt: `${name}. ${text} ${language}, ${tags.join(', ')}.` };
}

export function button(c, [label, id], index) {
  const x = Math.round((300 - 54 - label.length * 14.4) / 2);
  const content = icon(c, id, x, 31, 36) + txt(x + 54, 57, label, 24, c.fg);
  return { width: 300, height: 98, body: group(content, anim('flip', .2 * index)), alt: label };
}

export function footer(c) {
  const cells = Array.from({ length: 55 }, (_, i) => {
    const x = 39 + 22 * i;
    return rect(x, 83, 16, 16, c.scale[0]) + rect(x, 83, 16, 16, c.scale[3], 3, anim('pop', .04 * i));
  });
  const command = txt(39, 53, '$', 23, c.accent) + txt(67, 53, 'git push origin main', 22, c.fg);
  const status = txt(1240, 53, 'Everything up-to-date', 20, c.muted, right);
  const body = command + cells.join('') + group(status, anim('reveal', 2.45));
  return { width: 1280, height: 139, body, alt: 'git push origin main — Everything up-to-date' };
}
