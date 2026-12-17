import assert from 'node:assert/strict';
import test from 'node:test';
import { stats, languages, streak } from '../metrics.mjs';

const c = {
  bg: '#fbf3ec', fg: '#1e0b0c', muted: '#7a5e5a', accent: '#e1141a',
  scale: ['#f1e2dd', '#f7c6bf', '#f08a80', '#e1141a', '#9a0b10'],
};

function contributions(counts) {
  const days = counts.map((count, i) => ({ date: `2026-01-0${i + 1}`, count }));
  return streak(c, { days, total: counts.reduce((a, b) => a + b, 0) });
}

test('la racha excluye hoy si aún no hay actividad y termina tras un día completo vacío', () => {
  const { alt } = contributions([1, 1, 2, 0, 4, 2, 0]);
  assert.match(alt, /Racha actual de 2 días \(5 ene 26 – 6 ene 26\)/);
  assert.match(alt, /Mejor racha de 3 días \(1 ene 26 – 3 ene 26\)/);
  assert.match(contributions([1, 0, 0]).alt, /Racha actual de 0 días/);
  assert.match(contributions([0, 1]).alt, /Racha actual de 1 día \(2 ene 26\)/);
});

test('las proporciones redondeadas suman 100, incluso al agrupar lenguajes pequeños', () => {
  const equal = languages(c, { languages: { Blade: 1, PHP: 1, Vue: 1 } });
  assert.match(equal.alt, /Blade 34%, PHP 33%, Vue 33%/);
  const many = languages(c, { languages: { PHP: 8, Vue: 6, Blade: 5, CSS: 4, JS: 3, HTML: 2, C: 1 } });
  const counts = Array.from(many.alt.matchAll(/(\d+)%/g), match => Number(match[1]));
  assert.equal(counts.reduce((a, b) => a + b), 100);
  assert.match(many.alt, /Otros/);
});

test('no se fabrican porcentajes ni actividad cuando los datos son cero', () => {
  assert.doesNotMatch(languages(c, { languages: {} }).alt, /%/);
  const calendar = contributions([0, 0, 0]);
  assert.match(calendar.alt, /Mejor racha de 0 días/);
  const towers = stats(c, { commits: 0, prs: 0, issues: 0, stars: 0, repos: 0 });
  assert.doesNotMatch(towers.body + calendar.body, /NaN|Infinity|undefined/);
});
