import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { anim, group, rect, txt } from './svg.mjs';

// Cada fila se lee como una máscara binaria de cinco píxeles.
const letters = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[31,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
};

export async function portrait({ left, top, size }) {
  const source = sharp(fileURLToPath(new URL('./avatar.jpg', import.meta.url)))
    .extract({ left, top, width: size, height: size })
    .resize(40, 40).removeAlpha().toColourspace('srgb');
  const sourceRGB = await source.clone().raw().toBuffer();
  const data = await source.sharpen({ sigma: 0.7, m1: 0.6, m2: 0.9 }).raw().toBuffer();
  return Array.from({ length: 1600 }, (_, i) => {
    const [r, g, b] = data.subarray(i * 3, i * 3 + 3);
    const [red, , blue] = sourceRGB.subarray(i * 3, i * 3 + 3);
    if (blue > 125 && red - blue < 20) return -1;
    const light = 0.4 * r + 0.5 * g + 0.1 * b;
    return Math.min(6, Math.max(0, Math.floor((light - 15) / 29)));
  });
}

function mosaic(c, pixels) {
  const waves = Array(79).fill('');
  pixels.forEach((index, i) => {
    if (index < 0) return;
    const x = i % 40, y = Math.floor(i / 40);
    waves[x + y] += rect(x * 9 + 1, y * 9 + 1, 7.7, 7.7, c.face[index], 1.35);
  });
  const content = waves.map((wave, i) => group(wave, anim('reveal', i * 0.014))).join('');
  return group(`<rect width="360" height="360" fill="url(#pixels)"/>${content}`, 'transform="translate(50 30)"');
}

function cellIsLit(name, x, y) {
  if (x < 0 || y < 0 || y >= 7 || x % 6 === 5) return false;
  const row = letters[name[Math.floor(x / 6)]]?.[y] ?? 0;
  return Boolean(row & (16 >> (x % 6)));
}

function word(c, name) {
  if (!/^[A-Z]{1,8}$/.test(name)) throw new Error('El titular debe tener de 1 a 8 letras A-Z.');
  const cols = Math.max(27, name.length * 6 + 3);
  const size = +(756 / cols).toFixed(2), rows = Math.floor(252 / size);
  const padding = (cols - (name.length * 6 - 1)) / 2;
  let body = '';
  for (let x = 0; x < cols; x++) {
    let on = '', noise = '';
    for (let y = 0; y < rows; y++) {
      const tile = fill => rect(+(x * size).toFixed(2), +(y * size).toFixed(2), size - 4, size - 4, fill, 3);
      body += tile(c.scale[0]);
      const random = Math.abs(Math.sin(x * 819 + y * 57 + 1) * 8192) % 1;
      if (random > .44) noise += tile(c.scale[1 + Math.floor((random - .44) * 5)]);
      if (cellIsLit(name, x - padding, y - Math.floor((rows - 7) / 2))) on += tile(c.scale[3]);
    }
    body += group(noise, `opacity="0" ${anim('noise', x / cols * 1.05)}`);
    if (on) body += group(on, anim('sweep', .48 + x / cols * 1.1));
  }
  return group(body, 'transform="translate(475 31)"');
}

const css = `
  .noise{animation-name:noise}
  @keyframes noise{0%,2%{opacity:.85}5%,98%{opacity:0}100%{opacity:.85}}
  .sweep{animation-name:sweep}
  @keyframes sweep{
    0%,100%{opacity:0;transform:scaleY(.2)}
    4%,96%{opacity:1;transform:scaleY(1)}
    8%,16%{filter:brightness(1)}
    11%{filter:brightness(1.6)}
  }`;

export function header(c, config, pixels) {
  const { headline, name, role, location } = config;
  const pattern = rect(1, 1, 7.7, 7.7, c.scale[0], 1.35);
  const defs = `<defs><pattern id="pixels" patternUnits="userSpaceOnUse" width="9" height="9">${pattern}</pattern></defs>`;
  const body = defs + mosaic(c, pixels) + word(c, headline) +
    txt(475, 330, role, 24, c.fg) + rect(476, 356, 10, 10, c.accent, 2) +
    txt(497, 367, location, 19, c.muted);
  return { width: 1280, height: 420, body, css, alt: `${name} — ${role}. ${location}.` };
}
