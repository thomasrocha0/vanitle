// Generates simplified plate SVGs in public/plates/ and their rules in server/data/plates.json
// for every state listed in STATES below. California and Alaska are drawn by hand and are left alone.
//
// Run with: node scripts/generate-plates.mjs
// Editing a state: change its entry in STATES and run the script again.

import { readFileSync, writeFileSync } from 'node:fs';

const PLATES_DIR = new URL('../public/plates/', import.meta.url);
const JSON_PATH = new URL('../server/data/plates.json', import.meta.url);

// ---------- Sources ----------

const SRC = {
  vpg: 'https://www.vanityplategenerator.com/blog/vanity-plate-character-limits-by-state',
  lp7: 'https://7letterlicenseplategenerator.app/learn/7-character-plate-state-rules',
  designs: 'https://en.wikipedia.org/wiki/United_States_license_plate_designs_and_serial_formats',
  vanityWiki: 'https://en.wikipedia.org/wiki/Vanity_plate',
};
const DEFAULT_SOURCES = [SRC.vpg, SRC.lp7, SRC.designs];

// ---------- Drawing helpers (all coordinates in the 300x150 viewBox) ----------

const FONTS = {
  sans: 'Arial, Helvetica, sans-serif',
  serif: "Georgia, 'Times New Roman', serif",
  script: "'Brush Script MT', 'Segoe Script', 'Lucida Handwriting', cursive",
};

const STAR = 'M0,-1 L0.2245,-0.309 L0.951,-0.309 L0.363,0.118 L0.588,0.809 L0,0.382 L-0.588,0.809 L-0.363,0.118 L-0.951,-0.309 L-0.2245,-0.309 Z';

const star = (x, y, r, fill) => `<path d="${STAR}" transform="translate(${x} ${y}) scale(${r})" fill="${fill}"/>`;
const poly = (points, fill, extra = '') => `<polygon points="${points}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const group = (attrs, ...children) => `<g ${attrs}>${children.join('')}</g>`;

const pine = (x, y, s, fill) =>
  group(`transform="translate(${x} ${y}) scale(${s})" fill="${fill}"`,
    poly('0,-30 -10,-12 10,-12', fill), poly('0,-20 -14,2 14,2', fill), poly('0,-8 -18,16 18,16', fill),
    rect(-3, 16, 6, 8, fill));

const orange = (x, y) =>
  group(`transform="translate(${x} ${y})"`,
    `<ellipse cx="-12" cy="-14" rx="10" ry="5" fill="#3d9a4a" transform="rotate(-25 -12 -14)"/>`,
    `<ellipse cx="12" cy="-14" rx="10" ry="5" fill="#3d9a4a" transform="rotate(25 12 -14)"/>`,
    circle(0, 2, 17, '#f28c1e'), circle(-6, -4, 4, '#f8b45a'),
    circle(-20, -4, 3, '#ffffff'), circle(20, -4, 3, '#ffffff'));

const magnolia = (x, y) =>
  group(`transform="translate(${x} ${y})"`,
    circle(0, 0, 22, '#2a55a8'),
    ...[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-10" rx="6" ry="11" fill="#ffffff" transform="rotate(${a})"/>`),
    circle(0, 0, 4, '#f2c230'));

const zia = (x, y, r, fill) => {
  const rays = [];
  for (const angle of [0, 90, 180, 270]) {
    for (const offset of [-4.5, -1.5, 1.5, 4.5]) {
      rays.push(`<line x1="${offset}" y1="${-r - 3}" x2="${offset}" y2="${-r - (Math.abs(offset) < 2 ? 14 : 10)}" stroke="${fill}" stroke-width="2" transform="rotate(${angle})"/>`);
    }
  }
  return group(`transform="translate(${x} ${y})"`, `<circle r="${r}" fill="none" stroke="${fill}" stroke-width="3"/>`, ...rays);
};

const tristar = (x, y) =>
  group(`transform="translate(${x} ${y})"`,
    circle(0, 0, 22, '#c8312f'), circle(0, 0, 18, '#ffffff'), circle(0, 0, 16, '#2a4f9e'),
    star(0, -7, 6, '#ffffff'), star(-7, 5, 6, '#ffffff'), star(7, 5, 6, '#ffffff'));

const firTree = (x, y) =>
  group(`transform="translate(${x} ${y})"`,
    rect(-2, 26, 4, 8, '#6b4a2b'),
    poly('0,-36 -8,-20 8,-20', '#2f7a43'), poly('0,-28 -13,-4 13,-4', '#2f7a43'),
    poly('0,-14 -17,12 17,12', '#2f7a43'), poly('0,0 -21,28 21,28', '#2f7a43'));

const horse = (x, y, fill) =>
  group(`transform="translate(${x} ${y})" fill="${fill}" stroke="${fill}" stroke-linecap="round"`,
    `<ellipse rx="15" ry="6.5" transform="rotate(-28)"/>`,
    path('M9,-8 L17,-21 L23,-17 L14,-5 Z', fill),
    `<path d="M-11,5 L-17,19 M-6,7 L-9,20 M8,-1 L19,5 M10,-4 L21,-1" stroke-width="3.2" fill="none"/>`,
    `<path d="M-13,3 L-22,-5" stroke-width="2.5" fill="none"/>`,
    circle(0, -18, 3.4, fill), `<path d="M0,-15 L-1,-7 M0,-13 L-8,-21" stroke-width="2.6" fill="none"/>`,
    rect(-4, -23, 8, 2, fill));

const bell = (x, y, s, fill) =>
  group(`transform="translate(${x} ${y}) scale(${s})" fill="${fill}"`,
    rect(-4, -20, 8, 5, fill), path('M-13,12 C-13,-4 -8,-15 0,-15 C8,-15 13,-4 13,12 L17,16 L-17,16 Z', fill),
    `<path d="M2,-6 L-1,2 L3,8" stroke="#ffffff" stroke-width="1.5" fill="none"/>`);

const anchor = (x, y, s, fill) =>
  group(`transform="translate(${x} ${y}) scale(${s})" stroke="${fill}" stroke-width="3" fill="none" stroke-linecap="round"`,
    '<circle cx="0" cy="-13" r="3.5"/>', '<path d="M0,-9 L0,14 M-8,-4 L8,-4 M-12,6 C-10,14 -4,15 0,15 C4,15 10,14 12,6"/>');

const palmetto = (x, y, fill) =>
  group(`transform="translate(${x} ${y})" stroke="${fill}" stroke-linecap="round" fill="none"`,
    '<path d="M0,-8 L1,34" stroke-width="4"/>',
    ...[-70, -40, -12, 15, 45, 75].map((a) => `<path d="M0,-8 Q${Math.sin(a * Math.PI / 180) * 10},-22 ${Math.sin(a * Math.PI / 180) * 18},${-8 - Math.cos(a * Math.PI / 180) * 14}" stroke-width="3"/>`),
    `<path d="M-14,-30 A9,9 0 1,0 -2,-38 A7,7 0 1,1 -14,-30 Z" fill="${fill}" stroke="none"/>`);

const lincoln = (fill) =>
  path('M10,126 C10,106 18,96 24,92 C18,86 16,76 18,66 C20,54 30,46 40,50 C47,53 49,61 47,67 L51,73 L47,75 C49,81 47,89 43,93 C51,97 57,106 60,126 Z', fill, 'opacity="0.45"');

const oldMan = (fill) =>
  path('M6,124 L6,52 L22,46 L30,54 L26,62 L34,68 L28,74 L34,82 L26,90 L32,100 L22,108 L28,124 Z', fill, 'opacity="0.55"');

const rushmore = (fill) =>
  group(`fill="${fill}" opacity="0.28"`,
    path('M40,124 C50,90 70,70 90,76 C100,58 120,56 132,70 C142,52 166,52 176,70 C188,58 212,62 220,80 C240,74 256,96 262,124 Z', fill),
    ...[96, 132, 172, 214].map((x) => `<ellipse cx="${x}" cy="88" rx="11" ry="15"/>`));

const flyer = (fill) =>
  group(`stroke="${fill}" stroke-width="1.6" fill="none" opacity="0.35"`,
    '<path d="M110,62 L190,62 M114,72 L186,72"/>',
    '<path d="M122,62 L122,72 M138,62 L138,72 M162,62 L162,72 M178,62 L178,72 M150,72 L150,80 M96,66 L110,66 M190,66 L204,66"/>');

const buffalo = (x, y, fill) =>
  path(`M${x},${y} c0,-10 6,-16 16,-16 c8,0 12,4 18,4 c6,0 8,4 8,8 l-2,8 l-2,0 l0,-5 l-4,0 l0,5 l-3,0 l0,-6 c-6,2 -14,2 -20,0 l0,6 l-3,0 l0,-6 l-4,0 l0,6 l-3,0 Z`, fill);

const skyline = (x0, base, fill, opacity = 0.5, scale = 1) => {
  const heights = [18, 30, 22, 40, 26, 34, 20, 46, 24, 30, 16, 28, 36, 22];
  let x = x0;
  const parts = heights.map((h, i) => {
    const w = 8 + (i % 3) * 3;
    const r = rect(x, base - h * scale, w, h * scale, fill);
    x += w + 2;
    return r;
  });
  return group(`opacity="${opacity}"`, ...parts);
};

const diamonds = (stroke) => {
  const parts = [];
  for (let y = 10; y < 150; y += 20) {
    for (let x = (y / 20) % 2 ? 20 : 0; x < 310; x += 40) {
      parts.push(`<path d="M${x},${y - 9} L${x + 9},${y} L${x},${y + 9} L${x - 9},${y} Z"/>`);
    }
  }
  return group(`fill="none" stroke="${stroke}" stroke-width="1.2" opacity="0.45"`, ...parts);
};

const rays = (colors) =>
  group('opacity="0.16"',
    ...colors.map((c, i) => {
      const a1 = Math.PI + (i * Math.PI) / colors.length;
      const a2 = Math.PI + ((i + 1) * Math.PI) / colors.length;
      return poly(`150,150 ${150 + Math.cos(a1) * 260},${150 + Math.sin(a1) * 260} ${150 + Math.cos(a2) * 260},${150 + Math.sin(a2) * 260}`, c);
    }));

const rainbow = () =>
  group('fill="none" stroke-width="4" opacity="0.6"',
    ...['#e0453a', '#f39a2b', '#f2d230', '#4fae4a', '#3a7fd0', '#7a4fb0'].map(
      (c, i) => `<path d="M-10,128 A170,110 0 0,1 310,128" stroke="${c}" transform="translate(0 ${i * 4})"/>`));

const turbine = (x, y, fill) =>
  group(`stroke="${fill}" stroke-linecap="round"`,
    `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 40}" stroke-width="2"/>`,
    ...[0, 120, 240].map((a) => `<line x1="${x}" y1="${y}" x2="${x}" y2="${y - 14}" stroke-width="2.5" transform="rotate(${a} ${x} ${y})"/>`));

const barn = (x, y, s, fill) =>
  group(`transform="translate(${x} ${y}) scale(${s})"`,
    rect(-12, -10, 24, 14, fill), poly('-14,-10 0,-20 14,-10', fill), rect(-4, -4, 8, 8, '#ffffff', 'opacity="0.8"'));

const sticker = (x, y, fill) => group('', rect(x, y, 40, 20, fill, 'rx="3"'), rect(x, y + 14, 40, 6, '#000000', 'opacity="0.12"'));
const countySticker = (fill) => rect(118, 124, 64, 14, fill, 'rx="2"');

// ---------- State specs ----------
// bg: color, or array of colors for a top-to-bottom gradient.
// top/bottom: { text, color, font, size, spacing, y, fit }.
// layout: 'full' (one box), 'split' (box on each side of a center graphic), 'left' (graphic on the left).
// text: color of the characters the game draws.
// rules.symbols: extra characters beyond letters/digits/space.

const STATES = [
  {
    name: 'Alabama', bg: ['#9fd3f2', '#ffffff'], border: '#1c3a78', text: '#1c3a78',
    deco: [path('M0,116 Q75,106 150,116 T300,116 V150 H0 Z', '#4c9bd6', 'opacity="0.45"')],
    top: { text: 'ALABAMA', color: '#1c3a78' }, bottom: { text: 'HEART OF DIXIE', color: '#1c3a78' },
    rules: { max: 7 },
    review: ['Character color and text placement are not stated in the sources; drawn from a general description (bay and sky graphic).'],
  },
  {
    name: 'Arizona', bg: ['#f3a447', '#fde3a8', '#ffffff'], border: '#5a3a7a', text: '#1e5a3a',
    deco: [poly('0,150 0,118 40,104 70,114 110,98 150,112 190,100 230,114 270,102 300,110 300,150', '#8a5a9e', 'opacity="0.7"')],
    top: { text: 'ARIZONA', color: '#3a2457' }, bottom: { text: 'GRAND CANYON STATE', color: '#ffffff' },
    rules: { max: 7 },
    review: ['Header and footer colors are guesses; sources only describe a desert landscape with dark green characters.'],
  },
  {
    name: 'Arkansas', bg: '#ffffff', border: '#1f4e9c', text: '#111111',
    deco: [diamonds('#6fa3db')],
    top: { text: 'ARKANSAS', color: '#1f4e9c' }, bottom: { text: 'THE NATURAL STATE', color: '#c0392b' },
    rules: { max: 7 },
    review: ['Header and footer colors are guesses; sources only describe black characters on a diamond background.'],
  },
  {
    name: 'Colorado', bg: '#ffffff', border: '#1f7a4a', text: '#1f6b3f',
    deco: [poly('0,0 300,0 300,30 270,40 240,28 210,42 180,26 150,40 120,24 90,38 60,26 30,40 0,30', '#1f7a4a')],
    top: { text: 'COLORADO', color: '#ffffff', y: 22, size: 17 }, bottom: null,
    rules: { max: 7 },
    review: [],
  },
  {
    name: 'Connecticut', bg: ['#2a5aa8', '#ffffff'], border: '#1f3f80', text: '#1f3f80',
    top: { text: 'Connecticut', color: '#ffffff', font: 'serif', spacing: 1 }, bottom: { text: 'CONSTITUTION STATE', color: '#1f3f80' },
    rules: { max: 7, spaces: false },
    review: ['One source allows a period (.); the other allows no symbols, so none are included.'],
  },
  {
    name: 'Delaware', bg: '#14245a', border: '#e8b830', text: '#f2c230', stickerColor: '#f6e7b0',
    top: { text: 'DELAWARE', color: '#f2c230' }, bottom: { text: 'THE FIRST STATE', color: '#f2c230' },
    rules: { max: 6, spaces: false },
    review: ['Sources disagree on length (6 vs 7) and spaces (allowed vs not); the stricter rule is used.'],
  },
  {
    name: 'Florida', bg: '#ffffff', border: '#1e7a3c', text: '#1e7a3c', layout: 'split',
    deco: [orange(150, 84)],
    top: { text: 'MYFLORIDA.COM', color: '#1e7a3c', size: 16 }, bottom: { text: 'SUNSHINE STATE', color: '#1e7a3c' },
    rules: { max: 7 },
    review: ['Whether personalized characters are split around the center orange (as standard serials are) is not confirmed.'],
  },
  {
    name: 'Georgia', bg: '#ffffff', border: '#333333', text: '#111111',
    deco: [countySticker('#cfd8e3')],
    top: { text: 'GEORGIA', color: '#111111' }, bottom: null,
    rules: { max: 7 },
    review: [],
  },
  {
    name: 'Hawaii', bg: '#ffffff', border: '#333333', text: '#111111',
    deco: [rainbow()],
    top: { text: 'ALOHA STATE', color: '#111111', size: 12 }, bottom: { text: 'HAWAII', color: '#111111', size: 16, spacing: 4 },
    rules: { max: 6 },
    review: ['Sources disagree on length (6 vs 7) and on a hyphen (-); the stricter rule is used and no hyphen is included.', 'Positions of "HAWAII" and "ALOHA STATE" are from memory, not the sources.'],
  },
  {
    name: 'Idaho', bg: ['#e8524a', '#f9c5b0', '#ffffff'], border: '#1f3f7a', text: '#111111',
    deco: [poly('0,150 0,116 50,100 90,112 140,94 190,110 240,98 300,112 300,150', '#1f3f7a')],
    top: { text: 'SCENIC IDAHO', color: '#ffffff' }, bottom: { text: 'FAMOUS POTATOES', color: '#ffffff' },
    rules: { max: 7 },
    review: [],
  },
  {
    name: 'Illinois', bg: ['#7fb2e5', '#ffffff'], border: '#1f3f80', text: '#c0262d', layout: 'left',
    deco: [skyline(70, 124, '#9db6d1', 0.45), lincoln('#7d7d7d')],
    top: { text: 'Illinois', color: '#111111', font: 'serif', size: 22 }, bottom: { text: 'LAND OF LINCOLN', color: '#111111' },
    rules: { max: 7 },
    review: ['Character color is not stated in the sources; red is from memory.', 'One source says vanity plates are all letters or all numbers, with letter-number mixes only in set formats. Not enforced here.'],
  },
  {
    name: 'Indiana', bg: ['#bfe0f5', '#ffffff', '#d4eabd'], border: '#1f3a7a', text: '#1f3a7a',
    deco: [barn(250, 120, 1.2, '#b8433a')],
    top: { text: 'INDIANA', color: '#1f3a7a' }, bottom: null,
    rules: { max: 7 },
    review: ['Sources disagree on length (7 vs 8); the stricter rule is used.', 'State name position is not stated in the sources.'],
  },
  {
    name: 'Iowa', bg: ['#4f9be0', '#cfe8fa'], border: '#2f6f2f', text: '#111111',
    deco: [skyline(40, 112, '#ffffff', 0.55), path('M0,112 Q80,102 160,112 T300,110 V150 H0 Z', '#5aa642'), turbine(262, 66, '#ffffff')],
    top: { text: 'IOWA', color: '#ffffff', size: 22, spacing: 4 }, bottom: null,
    rules: { max: 7 },
    review: [],
  },
  {
    name: 'Kansas', bg: ['#a9d4f0', '#ffffff', '#f3d27a'], border: '#555555', text: '#111111',
    deco: [poly('12,10 258,10 266,18 266,26 288,32 288,140 12,140', 'none', 'stroke="#555555" stroke-width="3"')],
    top: { text: 'KANSAS', color: '#222222' }, bottom: { text: 'TO THE STARS', color: '#222222' },
    rules: { max: 7 },
    review: [],
  },
  {
    name: 'Kentucky', bg: ['#ffffff', '#a9cdee'], border: '#1f3f80', text: '#1f3f80',
    deco: [countySticker('#ffffff')],
    top: { text: 'Kentucky', color: '#1f3f80', font: 'script', size: 26 }, bottom: null,
    rules: { max: 7 },
    review: ['The state outline to the left of the characters is left out.', 'One source allows a hyphen (-); the other allows no symbols, so none is included.', 'One source says the letters I, O, Q and U are banned. Not enforced here.'],
  },
  {
    name: 'Louisiana', bg: '#ffffff', border: '#1f3f9a', text: '#1f3f9a',
    top: { text: 'LOUISIANA', color: '#1f3f9a' }, bottom: { text: "SPORTSMAN'S PARADISE", color: '#1f3f9a' },
    rules: { max: 7 },
    review: ['One source allows a period (.) and an apostrophe (\'); the other allows no symbols, so none are included.', 'One source says plates must start with at least 2 letters. Not enforced here.', 'The temporary America 250 symbol in the center is left out.'],
  },
  {
    name: 'Maine', bg: '#ffffff', border: '#1f3f80', text: '#1f3f80', layout: 'left',
    deco: [pine(38, 92, 1.2, '#1e6b3a'), star(38, 46, 6, '#1f3f80')],
    top: { text: 'MAINE', color: '#1f3f80' }, bottom: { text: 'VACATIONLAND', color: '#1f3f80' },
    rules: { max: 7 },
    review: [],
  },
  {
    name: 'Maryland', bg: '#ffffff', border: '#333333', text: '#111111',
    deco: [group('', ...Array.from({ length: 13 }, (_, i) => rect(20 + i * 20, 40, 20, 4, ['#e8b830', '#111111', '#c0262d', '#ffffff'][i % 4])))],
    top: { text: 'Maryland', color: '#111111', font: 'serif', size: 22 }, bottom: { text: 'MARYLAND PROUD', color: '#111111' },
    rules: { max: 7 },
    review: ['One source allows a hyphen (-) and a period (.); the other allows no symbols, so none are included.', 'The flag graphic is drawn as a thin strip; its real position is not stated in the sources.'],
  },
  {
    name: 'Massachusetts', bg: '#ffffff', border: '#1f3f9a', text: '#c0262d',
    top: { text: 'Massachusetts', color: '#1f3f9a', font: 'serif', size: 20 }, bottom: { text: 'The Spirit of America', color: '#1f3f9a', font: 'script', size: 16 },
    rules: {
      max: 6, spaces: false,
      forbidden: ['^.?[0-9]', '[0-9][A-Z]', '^[A-Z]*0'],
      notes: 'Must start with at least 2 letters; digits only at the end; the first digit cannot be 0.',
    },
    review: ['Sources disagree on spaces; the stricter rule (no spaces) is used.', 'Start-with-letters and digits-at-end rules come from one source only.'],
  },
  {
    name: 'Michigan', bg: '#ffffff', border: '#1f4fa0', text: '#1f4fa0',
    deco: [path('M0,118 C60,104 120,130 180,116 S260,108 300,114 V150 H0 Z', '#1f4fa0')],
    top: { text: 'Pure Michigan', color: '#1f4fa0', font: 'script', size: 26 }, bottom: { text: 'michigan.org', color: '#ffffff' },
    rules: { max: 7, notes: 'One source says the letter O is printed as the digit 0.' },
    review: ['Letter O to digit 0 conversion comes from one source only. If true, clues should not use the letter O.'],
  },
  {
    name: 'Minnesota', bg: ['#cfe6f7', '#ffffff'], border: '#1f3f80', text: '#111111',
    deco: [poly('0,118 20,108 40,114 60,104 80,112 110,102 140,112 170,104 200,112 230,104 260,112 300,106 300,124 0,124', '#2f6b3a', 'opacity="0.7"'), rect(0, 122, 300, 28, '#3d86c6', 'opacity="0.55"')],
    top: { text: 'MINNESOTA', color: '#111111' }, bottom: { text: '10,000 LAKES', color: '#ffffff' },
    rules: { max: 7 },
    review: ['Header and footer text placement is from memory; sources list "Explore Minnesota.com" and "10,000 Lakes" without positions.'],
  },
  {
    name: 'Mississippi', bg: '#ffffff', border: '#1d3170', text: '#1d3170', layout: 'split',
    deco: [magnolia(150, 82)],
    top: { text: 'MISSISSIPPI', color: '#1d3170' }, bottom: null,
    rules: { max: 7 },
    review: ['Whether personalized characters are split around the magnolia separator is not confirmed.'],
  },
  {
    name: 'Missouri', bg: '#ffffff', border: '#1d3170', text: '#1d3170',
    deco: [
      path('M0,40 C70,30 150,48 300,36 L300,44 C150,56 70,38 0,48 Z', '#c22f2f'),
      circle(150, 82, 30, 'none', 'stroke="#9a9a9a" stroke-width="3" opacity="0.35"'), circle(150, 82, 22, '#9a9a9a', 'opacity="0.18"'),
      path('M0,122 C80,110 170,132 300,118 V150 H0 Z', '#1d3170'),
    ],
    top: { text: 'MISSOURI', color: '#1d3170' }, bottom: { text: 'SHOW-ME STATE', color: '#ffffff' },
    rules: { max: 6 },
    review: ['Sources disagree on length (6 vs 7) and on a hyphen (-) and apostrophe (\'); the stricter rule is used and no symbols are included.'],
  },
  {
    name: 'Montana', bg: '#1f4f9c', border: '#ffffff', text: '#ffffff', stickerColor: '#f2c230',
    top: { text: 'MONTANA', color: '#ffffff' }, bottom: { text: 'TREASURE STATE', color: '#ffffff' },
    rules: { max: 7, notes: 'One source says the letter O is printed as the digit 0.' },
    review: ['The white state outline is left out.', 'One source allows an ampersand (&); the other allows no symbols, so none is included.', 'Letter O to digit 0 conversion comes from one source only.'],
  },
  {
    name: 'Nebraska', bg: '#ffffff', border: '#1d3170', text: '#1d3170',
    deco: [rays(['#d94a3a', '#f2a93b', '#f2d230', '#4fae4a', '#3a7fd0', '#7a4fb0', '#d94a3a', '#f2a93b'])],
    top: { text: 'NEBRASKA', color: '#1d3170' }, bottom: null,
    rules: { max: 7 },
    review: [],
  },
  {
    name: 'Nevada', bg: ['#7ec4ea', '#d6eef9'], border: '#333333', text: '#111111',
    deco: [
      poly('0,150 0,112 60,96 110,110 170,92 230,108 300,98 300,150', '#7a5aa8'),
      poly('0,150 0,122 70,108 130,120 200,106 260,118 300,112 300,150', '#e0783a'),
      poly('0,150 0,132 80,122 160,132 240,122 300,128 300,150', '#2f8f8a'),
    ],
    top: { text: 'NEVADA', color: '#111111', font: 'serif', spacing: 4 }, bottom: { text: 'HOME MEANS NEVADA', color: '#ffffff' },
    rules: { max: 7 },
    review: ['The small state-shaped separator used on standard serials is left out.'],
  },
  {
    name: 'New Hampshire', bg: '#ffffff', border: '#1e6b3a', text: '#1e6b3a', layout: 'left',
    deco: [oldMan('#7d7d7d'), pine(46, 112, 0.6, '#1e6b3a')],
    top: { text: 'NEW HAMPSHIRE', color: '#1e6b3a' }, bottom: { text: 'LIVE FREE OR DIE', color: '#1e6b3a' },
    rules: {
      max: 7,
      symbols: [
        { char: '&', name: 'ampersand' }, { char: '+', name: 'plus' }, { char: '-', name: 'hyphen' },
      ],
      symbolRules: 'At most 2 symbols on a plate.',
      maxSymbols: 2,
      notes: 'One source says the digit 0 is not allowed.',
    },
    review: ['Symbols (& + -) come from one source only; the other lists none.', 'Header and footer placement and the Old Man graphic position are from memory.'],
  },
  {
    name: 'New Jersey', bg: ['#fff7cf', '#f6d24a'], border: '#111111', text: '#111111',
    top: { text: 'New Jersey', color: '#111111', font: 'serif', size: 20 }, bottom: { text: 'Garden State', color: '#111111', font: 'serif' },
    rules: { max: 7, spaces: false },
    review: ['Sources disagree on spaces; the stricter rule (no spaces) is used.', 'The state-shaped separator used on standard serials is left out.'],
    sources: [SRC.vpg, SRC.lp7, SRC.designs, SRC.vanityWiki],
  },
  {
    name: 'New Mexico', bg: '#f6d02f', border: '#c0262d', text: '#c0262d', layout: 'split',
    deco: [zia(150, 82, 8, '#c0262d'), pine(22, 118, 0.6, '#2fa39a'), pine(278, 118, 0.6, '#2fa39a')],
    top: { text: 'NEW MEXICO', color: '#c0262d' }, bottom: { text: 'LAND OF ENCHANTMENT', color: '#c0262d' },
    rules: { max: 7 },
    review: ['Sources disagree on length (7 vs 8 on some designs); 7 is used.', 'The Zia position (center separator) is from memory. Yucca graphics are drawn as simple turquoise shapes.'],
  },
  {
    name: 'New York', bg: '#ffffff', border: '#1d3170', text: '#1d3170',
    deco: [rect(0, 122, 300, 28, '#1d3170'), skyline(150, 124, '#1d3170', 1, 0.45), path('M40,124 L46,104 L52,124 Z', '#1d3170'), rect(140, 108, 5, 16, '#1d3170'), path('M60,124 Q80,108 100,124 Z', '#4f8fd0')],
    top: { text: 'NEW YORK', color: '#1d3170', spacing: 3 }, bottom: { text: 'EXCELSIOR', color: '#ffffff', spacing: 3 },
    rules: { min: 2, max: 8 },
    review: ['The state-shaped separator used on standard serials is left out.'],
  },
  {
    name: 'North Carolina', bg: '#ffffff', border: '#1f3f9a', text: '#1f3f9a',
    deco: [flyer('#1f3f9a')],
    top: { text: 'FIRST IN FLIGHT', color: '#c0262d', size: 13, spacing: 2 }, bottom: { text: 'NORTH CAROLINA', color: '#1f3f9a', spacing: 2 },
    rules: {
      max: 8,
      symbols: [
        { char: '&', name: 'ampersand', countsAs: 1 }, { char: '#', name: 'hash', countsAs: 1 },
        { char: '+', name: 'plus', countsAs: 1 }, { char: '$', name: 'dollar', countsAs: 1 },
        { char: '/', name: 'slash', countsAs: 1 }, { char: '=', name: 'equals', countsAs: 1 },
        { char: '*', name: 'asterisk', countsAs: 1 }, { char: '?', name: 'question mark', countsAs: 1 },
        { char: '@', name: 'at', countsAs: 1 }, { char: "'", name: 'apostrophe', countsAs: 0.5 },
        { char: '-', name: 'hyphen', countsAs: 0.5 }, { char: ',', name: 'comma', countsAs: 0.5 },
        { char: '!', name: 'exclamation mark', countsAs: 0.5 }, { char: ':', name: 'colon', countsAs: 0.5 },
        { char: '.', name: 'period', countsAs: 0.5 },
      ],
      symbolRules: 'Full-width symbols count as 1 character, half-width symbols as 1/2.',
    },
    review: ['The symbol list comes from one third-party source; NCDOT\'s special characters guide could not be read (404). The other source lists no symbols.', 'Header and footer placement is from memory.'],
  },
  {
    name: 'North Dakota', bg: ['#7fb8e6', '#fbe3b4', '#f6b26b'], border: '#333333', text: '#111111',
    deco: [path('M0,120 Q100,112 200,120 T300,118 V150 H0 Z', '#6f9a3a'), buffalo(30, 120, '#4a3424')],
    top: { text: 'LEGENDARY NORTH DAKOTA', color: '#111111', size: 13, spacing: 1, fit: 190 }, bottom: { text: 'PEACE GARDEN STATE', color: '#ffffff' },
    rules: { max: 7 },
    review: [],
  },
  {
    name: 'Ohio', bg: ['#fbd98a', '#fff6dc', '#cfe8b0'], border: '#1d3170', text: '#1d3170',
    deco: [rect(0, 0, 300, 32, '#1d3170'), path('M0,124 Q90,108 180,122 T300,116 V150 H0 Z', '#7aae4a'), countySticker('#ffffff')],
    top: { text: 'OHIO · BIRTHPLACE OF AVIATION', color: '#ffffff', size: 13, y: 22, spacing: 1, fit: 200 }, bottom: null,
    rules: { min: 4, max: 7 },
    review: ['Minimum of 4 comes from one source only.', 'One source allows a hyphen (-); the other allows no symbols, so none is included.', '"OHIO" in the top banner is from memory; the source only says the banner holds the slogan.'],
  },
  {
    name: 'Oklahoma', bg: '#c0302f', border: '#ffffff', text: '#ffffff', stickerColor: '#f2c230',
    deco: [group('fill="#2a4f9e"', ...[40, 80, 120, 160, 200, 240].map((x) => star(x + 10, 118, 6, '#2a4f9e')))],
    top: { text: 'OKLAHOMA', color: '#ffffff' }, bottom: { text: 'IMAGINE THAT', color: '#ffffff' },
    rules: { max: 7 },
    review: ['One source allows a hyphen (-); the other allows no symbols, so none is included.', 'The blue images along the bottom are drawn as stars; the white star separator is left out.'],
  },
  {
    name: 'Oregon', bg: ['#c9b6e4', '#fbe6d0', '#ffffff'], border: '#1d3170', text: '#1d3170', layout: 'split',
    deco: [poly('90,124 150,60 210,124', '#a89ad0', 'opacity="0.6"'), firTree(150, 84)],
    top: { text: 'OREGON', color: '#1d3170', spacing: 4 }, bottom: null,
    rules: { max: 6 },
    review: ['Sources disagree on length (6 vs 7) and a hyphen (-); the stricter rule is used and no hyphen is included.', 'Whether personalized characters are split around the center tree is not confirmed.'],
  },
  {
    name: 'Pennsylvania', bg: '#ffffff', border: '#1f3f9a', text: '#1f3f9a', layout: 'left',
    deco: [bell(38, 84, 1.3, '#b0812f')],
    top: { text: 'PENNSYLVANIA', color: '#1f3f9a' }, bottom: { text: 'LET FREEDOM RING', color: '#1f3f9a' },
    rules: { max: 7, symbols: [{ char: '-', name: 'hyphen' }] },
    review: ['The Liberty Bell position is not stated in the sources; drawn on the left.'],
  },
  {
    name: 'Rhode Island', bg: '#bfe0f5', border: '#1d3170', text: '#1d3170',
    deco: [group('fill="none" stroke="#ffffff" stroke-width="3" opacity="0.8"', ...[0, 1, 2, 3, 4].map((i) => `<path d="M0,${104 + i * 7} Q40,${98 + i * 7} 80,${104 + i * 7} T160,${104 + i * 7} T240,${104 + i * 7} T320,${104 + i * 7}"/>`)), anchor(26, 26, 0.9, '#1d3170')],
    top: { text: 'Rhode Island', color: '#1d3170', font: 'serif', size: 20 }, bottom: { text: 'OCEAN STATE', color: '#1d3170' },
    rules: { max: 6 },
    review: [],
  },
  {
    name: 'South Carolina', bg: '#ffffff', border: '#1f3f80', text: '#111111', layout: 'left',
    deco: [palmetto(36, 88, '#1f3f80')],
    top: { text: 'SOUTH CAROLINA', color: '#111111', size: 18 }, bottom: { text: 'WHERE THE REVOLUTIONARY WAR WAS WON', color: '#111111', size: 9, fit: 240 },
    rules: { max: 7 },
    review: ['Sources disagree on length (7 vs 8) and an ampersand (&); the stricter rule is used and no symbols are included.'],
  },
  {
    name: 'South Dakota', bg: ['#bfe0f5', '#ffffff'], border: '#1f3f9a', text: '#1f3f9a',
    deco: [rushmore('#6d6d6d')],
    top: { text: 'SOUTH DAKOTA', color: '#1f3f9a' }, bottom: { text: 'GREAT FACES. GREAT PLACES.', color: '#1f3f9a', size: 10 },
    rules: { max: 7, notes: 'One source says the digits 1 and 2 alone are not issued.' },
    review: [],
  },
  {
    name: 'Tennessee', bg: '#1f3f80', border: '#ffffff', text: '#ffffff', layout: 'split', stickerColor: '#f2c230',
    deco: [tristar(150, 82)],
    top: { text: 'TENNESSEE', color: '#ffffff', spacing: 3 }, bottom: { text: 'THE VOLUNTEER STATE', color: '#ffffff' },
    rules: { max: 7 },
    review: ['Character color is not stated in the sources; white is assumed on the blue plate.', 'The state outline around "TENNESSEE" is left out, and "THE VOLUNTEER STATE" is placed at the bottom instead of the left.', 'Whether personalized characters are split around the center Tri-Star is not confirmed.'],
  },
  {
    name: 'Texas', bg: '#ffffff', border: '#111111', text: '#111111',
    deco: [star(26, 26, 13, '#111111')],
    top: { text: 'TEXAS', color: '#111111', spacing: 4 }, bottom: { text: 'THE LONE STAR STATE', color: '#111111' },
    rules: { max: 7 },
    review: ['Sources disagree on symbols (one lists a heart, star, Texas silhouette, hyphen and period on some designs; the other lists a hyphen, apostrophe and ampersand); none are included.'],
  },
  {
    name: 'Utah', bg: ['#bcd8f2', '#ffffff'], border: '#1d3170', text: '#1d3170',
    deco: [poly('0,150 0,116 50,96 90,112 140,88 190,110 240,94 300,112 300,150', '#8fb3d9'), poly('125,99 140,88 155,99 147,96 140,101 133,96', '#ffffff')],
    top: { text: 'UTAH', color: '#1d3170', spacing: 4 }, bottom: { text: 'LIFE ELEVATED · GREATEST SNOW ON EARTH', color: '#1d3170', size: 9, fit: 250 },
    rules: { max: 7 },
    review: ['The skier graphic is drawn as mountains only. Both slogans are placed at the bottom; the source has "Life Elevated" at the top.'],
  },
  {
    name: 'Vermont', bg: '#1e6b3a', border: '#ffffff', text: '#ffffff', stickerColor: '#f2c230',
    deco: [pine(28, 34, 0.55, '#ffffff')],
    top: { text: 'VERMONT', color: '#ffffff', spacing: 3 }, bottom: { text: 'GREEN MOUNTAIN STATE', color: '#ffffff' },
    rules: { max: 7, notes: 'One source says the letter O is printed as the digit 0.' },
    review: ['Letter O to digit 0 conversion comes from one source only.'],
  },
  {
    name: 'Virginia', bg: '#ffffff', border: '#1f3f9a', text: '#1f3f9a',
    top: { text: 'Virginia', color: '#1f3f9a', font: 'serif', size: 22 }, bottom: { text: 'Virginia is for Lovers', color: '#1f3f9a', font: 'serif', size: 12 },
    rules: { max: 7, symbols: [{ char: '-', name: 'hyphen' }] },
    review: ['Wikipedia says spaces and hyphens count as half a character (up to 7.5 total). Treated here as a full character with a max of 7.', 'Sources disagree on @ and period (.); not included.'],
    sources: [SRC.vpg, SRC.lp7, SRC.designs, SRC.vanityWiki],
  },
  {
    name: 'Washington', bg: '#ffffff', border: '#1d3170', text: '#1d3170',
    deco: [poly('70,124 150,58 230,124', '#9cc3e6', 'opacity="0.5"'), poly('134,71 150,58 166,71 156,68 150,73 144,68', '#ffffff')],
    top: { text: 'Washington', color: '#c0262d', font: 'script', size: 28 }, bottom: { text: 'EVERGREEN STATE', color: '#1d3170' },
    rules: { max: 7 },
    review: ['One source allows a hyphen (-); the other table lists none, so none is included.'],
  },
  {
    name: 'West Virginia', bg: '#ffffff', border: '#1d3170', text: '#1f3f9a',
    deco: [rect(0, 0, 300, 34, '#1d3170')],
    top: { text: 'WEST VIRGINIA', color: '#ffffff', y: 24, size: 18, spacing: 2 }, bottom: { text: 'WILD, WONDERFUL', color: '#1f3f9a' },
    rules: { max: 7, notes: 'One source says numbers 1-2000 alone are not issued.' },
    review: ['Sources disagree on length (7 vs 8); 7 is used.', 'The state-outline separator is left out.'],
  },
  {
    name: 'Wisconsin', bg: ['#bfe0f5', '#ffffff'], border: '#111111', text: '#111111',
    deco: [path('M0,118 Q60,108 120,118 T240,114 T300,118 V150 H0 Z', '#7aae4a', 'opacity="0.7"'), rect(0, 124, 110, 26, '#3d86c6', 'opacity="0.5"'), barn(250, 116, 1, '#b8433a')],
    top: { text: 'WISCONSIN', color: '#111111' }, bottom: { text: "AMERICA'S DAIRYLAND", color: '#111111' },
    rules: { max: 7, notes: 'One source says the letter O is printed as the digit 0.' },
    review: ['Letter O to digit 0 conversion comes from one source only.'],
  },
  {
    name: 'Wyoming', bg: ['#b9bfcc', '#2a3f78'], border: '#c0262d', text: '#ffffff', layout: 'split',
    deco: [rect(6, 6, 288, 138, 'none', 'stroke="#ffffff" stroke-width="2" rx="9"'), horse(150, 84, '#ffffff')],
    top: { text: 'WYOMING', color: '#1d2a5a', spacing: 3, outline: '#ffffff' }, bottom: { text: "THAT'S WY", color: '#ffffff' },
    rules: { max: 5, notes: 'One source says no more than 3 W or M characters.' },
    review: ['Sources disagree on length (5 vs 7); the stricter rule is used.', 'The Bucking Horse and Rider position (center) is from memory.'],
  },
];

// ---------- SVG building ----------

function textEl(spec, defaults) {
  if (!spec) return '';
  const s = { font: 'sans', size: defaults.size, spacing: 2, y: defaults.y, ...spec };
  const weight = s.font === 'sans' ? ' font-weight="bold"' : '';
  const fit = s.fit ? ` textLength="${s.fit}" lengthAdjust="spacingAndGlyphs"` : '';
  const outline = s.outline ? ` stroke="${s.outline}" stroke-width="1" paint-order="stroke"` : '';
  return `<text x="150" y="${s.y}" text-anchor="middle" font-family="${FONTS[s.font]}" font-size="${s.size}"${weight} letter-spacing="${s.spacing}" fill="${s.color}"${outline}${fit}>${escapeXml(s.text)}</text>`;
}

function escapeXml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, '&apos;');
}

function plateSvg(state) {
  const id = slug(state.name);
  const defs = [`<clipPath id="${id}-clip"><rect x="2" y="2" width="296" height="146" rx="12"/></clipPath>`];
  let fill = state.bg;
  if (Array.isArray(state.bg)) {
    const stops = state.bg.map((c, i) => `<stop offset="${(i / (state.bg.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join('');
    defs.push(`<linearGradient id="${id}-bg" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>`);
    fill = `url(#${id}-bg)`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 150" width="300" height="150" role="img" aria-label="${state.name} license plate">
  <!-- Simplified rendering of the ${state.name} standard plate, generated by scripts/generate-plates.mjs.
       Characters are left out; draw them in the text areas given in server/data/plates.json. -->
  <defs>${defs.join('')}</defs>
  <rect x="2" y="2" width="296" height="146" rx="12" fill="${fill}"/>
  <g clip-path="url(#${id}-clip)">${(state.deco ?? []).join('')}</g>
  <g fill="#000000" opacity="0.15">
    <ellipse cx="86" cy="13" rx="6" ry="3"/><ellipse cx="214" cy="13" rx="6" ry="3"/>
    <ellipse cx="86" cy="137" rx="6" ry="3"/><ellipse cx="214" cy="137" rx="6" ry="3"/>
  </g>
  ${sticker(244, 10, state.stickerColor ?? '#6fa6e6')}
  ${textEl(state.top, { size: 20, y: 34 })}
  ${textEl(state.bottom, { size: 11, y: 138 })}
  <rect x="2" y="2" width="296" height="146" rx="12" fill="none" stroke="${state.border}" stroke-width="3"/>
</svg>
`;
}

// ---------- Rules building ----------

function textAreas(layout, max) {
  if (layout === 'split') {
    const left = Math.ceil(max / 2);
    return [
      { x: 22, y: 44, width: 100, height: 74, maxChars: left },
      { x: 178, y: 44, width: 100, height: 74, maxChars: max - left },
    ];
  }
  if (layout === 'left') return [{ x: 70, y: 46, width: 208, height: 72, maxChars: max }];
  return [{ x: 22, y: 46, width: 256, height: 72, maxChars: max }];
}

function plateEntry(state) {
  const r = state.rules;
  const characters = [
    { type: 'letter', values: 'A-Z', positions: 'any' },
    { type: 'digit', values: '0-9', positions: 'any' },
  ];
  if (r.spaces !== false) characters.push({ type: 'space', values: ' ', positions: 'interior', countsTowardLength: true });

  return {
    img: `plates/${slug(state.name)}.svg`,
    minLength: r.min ?? 2,
    maxLength: r.max,
    textColor: state.text,
    textAreas: textAreas(state.layout, r.max),
    characters,
    symbols: (r.symbols ?? []).map((s) => ({ positions: 'any', ...s })),
    symbolRules: r.symbolRules ?? (r.symbols?.length ? '' : 'No symbols.'),
    ...(r.maxSymbols ? { maxSymbols: r.maxSymbols } : {}),
    forbiddenPatterns: r.forbidden ?? [],
    notes: [r.notes, r.min ? null : 'minLength is a default; no source states a minimum.'].filter(Boolean).join(' '),
    needsReview: state.review.length > 0,
    reviewNotes: state.review,
    sources: state.sources ?? DEFAULT_SOURCES,
  };
}

const slug = (name) => name.toLowerCase().replace(/\s+/g, '-');

// ---------- Write files ----------

const plates = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
for (const state of STATES) {
  writeFileSync(new URL(`${slug(state.name)}.svg`, PLATES_DIR), plateSvg(state));
  plates[state.name] = plateEntry(state);
}

const sorted = Object.fromEntries(Object.keys(plates).sort().map((name) => [name, plates[name]]));
writeFileSync(JSON_PATH, JSON.stringify(sorted, null, 2) + '\n');
console.log(`Wrote ${STATES.length} plates; plates.json now has ${Object.keys(sorted).length} states.`);
