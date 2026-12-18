// Draws the demo pictures in preview/public/img: clean line illustrations in the EntreLaços
// palette (no emoji). Run: node preview/images.mjs
import { readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'public', 'img');

// Background, soft disc, line colour, accent colour.
const TONES = [
  ['#ffe9f0', '#ffd3e1', '#ffffff', '#6e0f3a', '#d81b60'],
  ['#fff4ea', '#ffe0cb', '#ffffff', '#6e0f3a', '#d81b60'],
  ['#6e0f3a', '#2a0b1a', '#8a1a4c', '#ffd6e4', '#ff5c93'],
  ['#ff8db3', '#d81b60', '#ff9fc0', '#ffffff', '#ffe1ec'],
  ['#f6ece2', '#e9d4c0', '#fffaf4', '#3b0820', '#c2185b'],
  ['#2a1420', '#170b12', '#3b1d2c', '#ffc9dc', '#ffb547'],
];

const rose = (x, y, r, A) => `
  <circle cx="${x}" cy="${y}" r="${r}"/>
  <path d="M${x - r * .45} ${y + r * .1} C ${x - r * .5} ${y - r * .55}, ${x + r * .5} ${y - r * .6}, ${x + r * .45} ${y} C ${x + r * .4} ${y + r * .4}, ${x - r * .15} ${y + r * .45}, ${x - r * .15} ${y + r * .05} C ${x - r * .15} ${y - r * .2}, ${x + r * .2} ${y - r * .2}, ${x + r * .15} ${y + r * .05}" stroke="${A}"/>`;

const ART = {
  bouquet: (L, A) => `
    <path d="M330 330 L400 560 M470 320 L400 560 M400 260 L400 560 M300 420 C 330 400, 350 400, 360 430 M500 410 C 470 395, 450 400, 442 428"/>
    <path d="M280 400 L400 660 L520 400 Z" fill="${L}" fill-opacity=".08"/>
    <path d="M330 400 L400 560 L470 400" stroke-opacity=".45"/>
    ${rose(330, 320, 58, A)}${rose(472, 310, 58, A)}${rose(400, 245, 62, A)}
    <path d="M400 585 C 360 545, 320 570, 352 600 C 372 616, 392 600, 400 585 C 408 600, 428 616, 448 600 C 480 570, 440 545, 400 585 Z" stroke="${A}"/>
    <path d="M392 598 L372 660 M408 598 L428 660" stroke="${A}"/>`,
  rose: (L, A) => `
    <path d="M400 370 C 395 460, 410 540, 400 640"/>
    <path d="M402 470 C 450 430, 500 440, 520 470 C 480 495, 440 495, 402 470 Z M398 540 C 350 505, 300 515, 285 545 C 320 565, 360 565, 398 540 Z"/>
    ${rose(400, 290, 95, A)}`,
  flower: (L, A) => `
    <rect x="310" y="360" width="180" height="250" rx="44" fill="${L}" fill-opacity=".08"/>
    <rect x="365" y="310" width="70" height="50" rx="8"/>
    <rect x="345" y="230" width="110" height="80" rx="18" stroke="${A}"/>
    <path d="M350 460 H450 M350 500 H420" stroke-opacity=".5"/>
    <path d="M560 300 v40 M540 320 h40 M250 420 v28 M236 434 h28" stroke="${A}"/>`,
  cake: (L, A) => `
    <rect x="250" y="450" width="300" height="150" rx="20" fill="${L}" fill-opacity=".08"/>
    <rect x="300" y="350" width="200" height="100" rx="16"/>
    <path d="M300 385 C 320 410, 340 410, 355 385 C 370 410, 390 410, 405 385 C 420 410, 440 410, 455 385 C 470 410, 490 410, 500 385" stroke="${A}"/>
    <path d="M250 490 C 275 515, 300 515, 320 490 C 340 515, 365 515, 385 490 C 405 515, 430 515, 450 490 C 470 515, 495 515, 520 490 C 535 505, 545 505, 550 495" stroke="${A}"/>
    <path d="M350 350 V300 M400 350 V290 M450 350 V300"/>
    <path d="M350 282 C 340 270, 350 255, 350 248 C 350 255, 360 270, 350 282 Z M400 272 C 390 260, 400 245, 400 238 C 400 245, 410 260, 400 272 Z M450 282 C 440 270, 450 255, 450 248 C 450 255, 460 270, 450 282 Z" stroke="${A}" fill="${A}" fill-opacity=".25"/>
    <path d="M210 620 H590"/>`,
  basket: (L, A) => `
    <path d="M285 430 C 285 250, 515 250, 515 430"/>
    <circle cx="340" cy="405" r="40" stroke="${A}"/><circle cx="420" cy="395" r="34"/><rect x="455" y="330" width="40" height="90" rx="12" stroke="${A}"/>
    <path d="M235 430 H565 L525 630 H275 Z" fill="${L}" fill-opacity=".08"/>
    <path d="M250 495 H550 M262 560 H538 M330 430 L315 630 M400 430 V630 M470 430 L485 630" stroke-opacity=".5"/>`,
  pen: (L, A) => `
    <rect x="290" y="240" width="230" height="330" rx="16" fill="${L}" fill-opacity=".08"/>
    <path d="M325 240 V570"/>
    <path d="M370 330 H480 M370 370 H460" stroke-opacity=".5"/>
    <path d="M375 440 C 400 410, 430 470, 455 440" stroke="${A}"/>
    <path d="M560 300 L470 600 L455 640 L485 610 L575 310 Z" stroke="${A}"/>`,
  candy: (L, A) => `
    <rect x="270" y="270" width="260" height="330" rx="18" fill="${L}" fill-opacity=".08"/>
    <path d="M270 380 H530 M270 490 H530 M357 270 V600 M443 270 V600" stroke-opacity=".5"/>
    <path d="M270 520 L320 470 L370 530 L420 470 L470 530 L530 480 V600 H270 Z" stroke="${A}" fill="${A}" fill-opacity=".15"/>`,
  dress: (L, A) => `
    <path d="M360 220 L368 330 M440 220 L432 330"/>
    <path d="M368 330 C 390 345, 410 345, 432 330 L520 620 C 440 650, 360 650, 280 620 Z" fill="${L}" fill-opacity=".08"/>
    <path d="M368 330 C 375 300, 425 300, 432 330"/>
    <path d="M362 365 H438" stroke="${A}"/>
    <path d="M340 450 C 360 470, 380 470, 400 450 C 420 470, 440 470, 460 450" stroke="${A}" stroke-opacity=".6"/>`,
  gift: (L, A) => `
    <rect x="270" y="390" width="260" height="220" rx="12" fill="${L}" fill-opacity=".08"/>
    <rect x="250" y="335" width="300" height="60" rx="12"/>
    <path d="M400 335 V610" stroke="${A}"/>
    <path d="M400 335 C 360 270, 300 280, 320 320 C 335 345, 380 340, 400 335 C 420 340, 465 345, 480 320 C 500 280, 440 270, 400 335 Z" stroke="${A}"/>`,
  tree: (L, A) => `
    <path d="M400 230 L300 380 H350 L270 500 H330 L240 620 H560 L470 500 H530 L450 380 H500 Z" fill="${L}" fill-opacity=".08"/>
    <path d="M400 620 V680"/>
    <path d="M400 175 l12 26 28 4 -20 20 5 28 -25 -13 -25 13 5 -28 -20 -20 28 -4 Z" stroke="${A}"/>
    <circle cx="370" cy="420" r="10" stroke="${A}"/><circle cx="440" cy="530" r="10" stroke="${A}"/><circle cx="340" cy="560" r="10" stroke="${A}"/>`,
};

// Which drawing each store's pictures get (from the old placeholder's subject).
const KIND = {
  'flores-da-ilha': 'bouquet', 'pastelaria-kianda': 'cake', 'cabazes-kilamba': 'basket',
  'essencia-perfumaria': 'flower', 'loja-banga': 'dress', 'chocolataria-mussulo': 'candy',
};
const special = { 'cabazes-kilamba-2': 'pen', 'pastelaria-kianda-3': 'candy', 'banner-natal': 'tree', 'banner-flores': 'rose', 'banner-bemvindo': 'gift' };

function picture(kind, tone) {
  const [bg1, bg2, disc, L, A] = TONES[tone % TONES.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>`
    + `<rect width="800" height="800" fill="url(#g)"/><circle cx="400" cy="430" r="285" fill="${disc}" fill-opacity=".45"/>`
    + `<circle cx="400" cy="430" r="330" fill="none" stroke="${L}" stroke-opacity=".12" stroke-width="2"/>`
    + `<g fill="none" stroke="${L}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">${ART[kind](L, A)}</g></svg>`;
}

function logo(text, tone) {
  const [, , , , A] = TONES[tone % TONES.length];
  const bg = ['#6e0f3a', '#d81b60', '#2a1420', '#a3134a', '#3b0820', '#c2185b'][tone % 6];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400"><rect width="400" height="400" fill="${bg}"/>`
    + `<circle cx="200" cy="200" r="150" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="4"/>`
    + `<text x="200" y="252" font-size="140" font-weight="700" font-style="italic" text-anchor="middle" fill="#fff" font-family="Fraunces,Georgia,serif">${text}</text>`
    + `<circle cx="300" cy="110" r="10" fill="${A === '#ffb547' ? A : '#ffb547'}"/></svg>`;
}

// Store covers are shown wide and cropped, so they get an abstract ribbon pattern instead of an object.
function cover(tone) {
  const [bg1, bg2, , L, A] = TONES[tone % TONES.length];
  const waves = Array.from({ length: 9 }, (_, i) => {
    const y = 120 + i * 70;
    return `<path d="M-50 ${y} C 150 ${y - 90}, 300 ${y + 90}, 450 ${y} S 750 ${y - 90}, 850 ${y}" stroke="${i % 3 === 1 ? A : L}" stroke-opacity="${i % 3 === 1 ? .55 : .14}" stroke-width="${i % 3 === 1 ? 6 : 3}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>`
    + `<rect width="800" height="800" fill="url(#g)"/><g fill="none" stroke-linecap="round">${waves}</g></svg>`;
}

const stores = Object.keys(KIND);
for (const f of readdirSync(dir).filter((n) => n.endsWith('.svg'))) {
  const name = f.replace(/\.svg$/, '');
  const storeIdx = Math.max(0, stores.findIndex((s) => name.startsWith(s)));
  if (name.endsWith('-logo')) {
    const initials = { 'flores-da-ilha': 'FD', 'pastelaria-kianda': 'PK', 'cabazes-kilamba': 'CD', 'essencia-perfumaria': 'EP', 'loja-banga': 'BM', 'chocolataria-mussulo': 'CM' }[stores[storeIdx]] ?? 'EL';
    writeFileSync(join(dir, f), logo(initials, storeIdx));
    continue;
  }
  if (name.endsWith('-cover')) { writeFileSync(join(dir, f), cover([2, 3, 5, 2, 3, 5][storeIdx])); continue; }
  const m = name.match(/^(.*)-(\d+)-([ab])$/);
  const key = m ? `${m[1]}-${m[2]}` : name;
  const kind = special[key] ?? special[name] ?? KIND[stores[storeIdx]] ?? 'gift';
  const tone = name.startsWith('banner') ? [2, 3, 5][['banner-natal', 'banner-bemvindo', 'banner-flores'].indexOf(name)] ?? 2
    : name.endsWith('-cover') ? 2 + (storeIdx % 2) * 3
    : (m ? Number(m[2]) * 2 + (m[3] === 'b' ? 1 : 0) + storeIdx : storeIdx);
  writeFileSync(join(dir, f), picture(kind, tone));
}
console.log('Pictures drawn in', dir);
