import { readFile } from 'node:fs/promises';
import subset from 'subset-font';

export const themes = {
  dark: {
    bg: '#140A0B', border: '#2E1A1C', fg: '#FBF3EC', muted: '#B29893', tile: '#211214',
    accent: '#FF454C', scale: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    face: ['#580B10', '#700E13', '#8C1016', '#AE1217', '#DA171D', '#FF4048', '#FF8C82'],
  },
  light: {
    bg: '#FBF3EC', border: '#EAD3CC', fg: '#1E0B0C', muted: '#7A5E5A', tile: '#F4E7E1',
    accent: '#CD1019', scale: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    face: ['#59070A', '#750A0F', '#9A0B10', '#CC1117', '#E94C50', '#FF968C', '#FFCFC4'],
  },
};

export function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export function rect(x, y, w, h, fill, radius = 3, attrs = '') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" ${attrs}/>`;
}

export function txt(x, y, text, size, fill, attrs = '') {
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${attrs}>${escape(text)}</text>`;
}

export const group = (inner, attrs = '') => `<g ${attrs}>${inner}</g>`;
export const anim = (name, delay) => `class="${name}" style="--d:${+delay.toFixed(3)}s"`;

export function heading(c, title, command) {
  return rect(38, 36, 12, 12, c.accent, 2) + txt(62, 49, title, 23, c.fg, 'font-weight="700"') +
    txt(81 + title.length * 13.8, 48, command, 18, c.muted);
}

const font = await readFile(new URL('../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2', import.meta.url));
const subsets = new Map();

async function typeface(body) {
  const text = [...body.matchAll(/<text [^>]+>([^<]*)<\/text>/g)].map(([, t]) => t).join('');
  const glyphs = [...new Set(text.replaceAll(/&\w+;/g, '&<>"\''))].sort().join('');
  if (!subsets.has(glyphs)) {
    const data = await subset(font, glyphs, { targetFormat: 'woff2' });
    subsets.set(glyphs, data.toString('base64'));
  }
  return `@font-face{font-family:JB;src:url(data:font/woff2;base64,${subsets.get(glyphs)}) format("woff2");font-weight:500}
  text{font-family:JB,"JetBrains Mono",monospace;font-variant-ligatures:none}`;
}

const animations = `
  .pop,.drop,.flip,.reveal,.branch,.sweep,.noise{
    transform-box:fill-box;transform-origin:center;animation:pop 12s ease-out var(--d,0s) infinite both
  }
  @keyframes pop{0%,99%,100%{opacity:0;transform:scale(.24)}3%{opacity:1;transform:scale(1.06)}5%,96%{opacity:1;transform:scale(1)}}
  .drop{animation-name:drop}
  @keyframes drop{0%,100%{opacity:0;transform:translateY(-36px)}3%{transform:translateY(2px)}5%,96%{opacity:1;transform:translateY(0)}}
  .flip{animation-name:flip}
  @keyframes flip{0%,100%{opacity:0;transform:scaleX(.04)}4%,96%{opacity:1;transform:scaleX(1)}}
  .reveal{animation-name:reveal}
  @keyframes reveal{0%,100%{opacity:0;transform:translateX(-10px)}4%,96%{opacity:1;transform:translateX(0)}}`;

export async function draw(c, { width, height, body, alt, css = '' }) {
  const bg = rect(1, 1, width - 2, height - 2, c.bg, 18, `stroke="${c.border}" stroke-width="2"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
<title>${escape(alt)}</title>
<style>
${await typeface(body)}
@media (prefers-reduced-motion:no-preference){${animations}
${css}}
</style>
${bg}
${body}
</svg>\n`;
}
