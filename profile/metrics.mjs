import { rect, txt, group, heading, anim } from './svg.mjs';

const center = 'text-anchor="middle"';
const right = 'text-anchor="end"';
const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const format = n => n.toLocaleString('es-CO');

function tower(c, x, index, height) {
  return Array.from({ length: 9 }, (_, row) => {
    const y = 303 - row * 22;
    const level = row === height - 1 ? 4 : row >= height / 2 ? 3 : 2;
    const fill = row < height ? c.scale[level] : c.scale[0];
    const blocks = [-33, -11, 11, 33].map(dx => rect(x + dx - 9, y, 18, 18, fill));
    return group(blocks.join(''), row < height ? anim('drop', index * 0.16 + row * 0.13) : '');
  }).join('');
}

export function stats(c, d) {
  const values = { Commits: d.commits, PRs: d.prs, Issues: d.issues, Stars: d.stars, Repos: d.repos };
  const peak = Math.log1p(Math.max(1, ...Object.values(values)));
  let body = heading(c, 'estadísticas', 'gh api graphql');
  Object.entries(values).forEach(([label, value], index) => {
    const x = 85 + index * 115;
    const rows = Math.ceil(9 * (Math.log1p(value) / peak));
    body += tower(c, x, index, rows);
    body += txt(x, 104, format(value), 26, c.fg, center);
    body += txt(x, 364, label, 21, c.muted, center);
  });
  const alt = `Últimos 12 meses, ${format(d.commits)} commits, ${d.prs} PR y ${d.issues} issues. ` +
    `En total, ${d.stars} estrellas y ${d.repos} repositorios públicos.`;
  return { width: 630, height: 400, body, alt };
}

const colors = new Map(Object.entries({
  PHP: '#777bb4', JavaScript: '#f1e05a', TypeScript: '#3178c6', Blade: '#f7523f', Vue: '#41b883',
  HTML: '#e34c26', CSS: '#9954d7', Astro: '#ec6000', Python: '#3572a5', SCSS: '#c6538c',
  Shell: '#89e051', Java: '#b07219', Go: '#00add8', EJS: '#a91e50', Ruby: '#cc342d',
}));

function languageColor(c, name, index) {
  if (name === 'Otros') return c.muted;
  if (name === 'JavaScript' && c.bg.toLowerCase() === '#fbf3ec') return '#b38608';
  const fallback = ['#4da4c6', '#c26cae', '#cf8935', '#548cdc', '#46a581', '#b86c51'];
  return colors.get(name) ?? fallback[index];
}

function topLanguages(languages) {
  const list = Object.entries(languages).filter(([, size]) => size > 0).sort((a, b) => b[1] - a[1]);
  if (list.length > 6) {
    const rest = list.splice(5).reduce((sum, [, size]) => sum + size, 0);
    list.push(['Otros', rest]);
  }
  return list;
}

// Reparte los redondeos entre los mayores restos para llenar exactamente 100 celdas.
function shares(c, languages) {
  const list = topLanguages(languages);
  const total = list.reduce((sum, [, bytes]) => sum + bytes, 0);
  const parts = list.map(([name, bytes], i) => {
    const fill = languageColor(c, name, i);
    const percent = 100 * bytes / total;
    return { name, fill, count: Math.floor(percent), rest: percent % 1 };
  });
  const left = 100 - parts.reduce((sum, part) => sum + part.count, 0);
  const largest = parts.toSorted((a, b) => b.rest - a.rest);
  for (const part of largest.slice(0, left)) part.count++;
  return parts.filter(part => part.count);
}

function languageLegend(c, parts) {
  if (!parts.length) return txt(345, 235, 'Sin datos', 22, c.muted);
  const step = Math.min(56, 274 / parts.length);
  return parts.map(({ name, count, fill }, i) => {
    const y = 225 + step * (i - (parts.length - 1) / 2);
    const label = name.length > 12 ? name.slice(0, 11) + '…' : name;
    return rect(337, y - 9, 18, 18, fill) + txt(368, y + 7, label, 21, c.fg) +
      txt(594, y + 7, count + '%', 21, c.fg, right);
  }).join('');
}

export function languages(c, d) {
  const parts = shares(c, d.languages);
  const cells = parts.flatMap(({ fill, count }) => Array(count).fill(fill));
  let body = heading(c, 'lenguajes', '1 bloque = 1%');
  for (let i = 0; i < 100; i++) {
    const x = 37 + (i % 10) * 28;
    const y = 87 + Math.floor(i / 10) * 28;
    body += rect(x, y, 24, 24, cells[i] ?? c.scale[0], 4, anim('pop', i * 0.023));
  }
  body += languageLegend(c, parts);
  const labels = parts.map(p => `${p.name} ${p.count}%`).join(', ');
  const alt = labels ? `Porcentaje de código en repositorios propios sin forks. ${labels}.` : 'Sin datos de lenguajes.';
  return { width: 630, height: 400, body, alt };
}

function streaks(days) {
  let current = [], longest = [];
  days.forEach(({ count }, i) => {
    if (!count) {
      if (i < days.length - 1) current = [];
      return;
    }
    current.push(i);
    if (current.length >= longest.length) longest = current;
  });
  return { current, longest };
}

function dateLabel(iso) {
  const [year, month, day] = iso.split('-');
  return `${Number(day)} ${months[month - 1]} ${year.slice(-2)}`;
}

function range(days) {
  if (!days.length) return 'Sin actividad';
  const start = dateLabel(days[0].date);
  return days.length === 1 ? start : start + ' – ' + dateLabel(days.at(-1).date);
}

function summary(c, y, name, value, period) {
  return txt(978, y, name, 20, c.fg) + txt(1243, y, value, 24, c.fg, right) +
    txt(978, y + 32, period, 18, c.muted);
}

function calendarLegend(c) {
  const shades = c.scale.map((fill, i) => rect(163 + i * 20, 291, 16, 16, fill)).join('');
  return txt(84, 305, 'Menos', 19, c.muted) + shades + txt(276, 305, 'Más', 19, c.muted) +
    rect(688, 291, 16, 16, c.scale[4], 3, `stroke="${c.fg}" stroke-width="2"`) +
    txt(719, 305, 'Mejor racha', 19, c.muted);
}

function calendar(c, days, longest) {
  const offset = days.length ? new Date(days[0].date).getUTCDay() : 0;
  const peak = Math.log1p(Math.max(1, ...days.map(day => day.count)));
  const weekday = ['lun', 'mié', 'vie'].map((day, i) => txt(36, 164 + i * 32, day, 18, c.muted));
  let body = weekday.join('');
  days.forEach(({ count, date }, i) => {
    const week = Math.floor((offset + i) / 7);
    const x = 84 + week * 16, y = 136 + ((offset + i) % 7) * 16;
    if (date.endsWith('-01')) body += txt(x, 109, months[Number(date.slice(5, 7)) - 1], 18, c.muted);
    const level = Math.ceil(4 * Math.log1p(count) / peak);
    body += rect(x, y, 13, 13, c.scale[level], 2, anim('pop', week * 0.021));
    if (i >= longest[0] && i <= longest.at(-1)) {
      const delay = 1.4 + (i - longest[0]) * 1.36 / longest.length;
      const mark = rect(x + 1, y + 1, 11, 11, c.scale[4], 2, `stroke="${c.fg}" stroke-width="2"`);
      body += group(mark, anim('pop', delay));
    }
  });
  return body + calendarLegend(c);
}

export function streak(c, d) {
  const { current, longest } = streaks(d.days);
  const length = run => run.length === 1 ? '1 día' : run.length + ' días';
  const period = run => range(run.map(i => d.days[i]));
  const body = heading(c, 'contribuciones', 'git log --since=1.year') +
    calendar(c, d.days, longest) +
    summary(c, 101, 'Total', format(d.total), range(d.days)) +
    summary(c, 187, 'Racha actual', length(current), period(current)) +
    summary(c, 273, 'Mejor racha', length(longest), period(longest));
  const alt = `${format(d.total)} contribuciones (${range(d.days)}). Racha actual de ${length(current)} ` +
    `(${period(current)}). Mejor racha de ${length(longest)} (${period(longest)}).`;
  return { width: 1280, height: 360, body, alt };
}
