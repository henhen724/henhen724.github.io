// Desktop sushi-bar scene. Loaded only when <html> has the `desktop` class.
// Data comes from the #bar-data JSON block rendered by layouts/index.html.
import * as THREE from 'three';

// ---------- small utilities ----------
const TAU = Math.PI * 2;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (k) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(k)); // ease-in-out sine
const lerp = (a, b, k) => a + (b - a) * k;
const now = () => performance.now() / 1000;

function rng(seed) { // mulberry32
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function pixTex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// Pixel map -> canvas. With `mirror`, each row is a left half reflected to the right.
function fromMap(rows, pal, mirror) {
  if (mirror) rows = rows.map((r) => r + [...r].reverse().join(''));
  const w = Math.max(...rows.map((r) => r.length));
  const c = makeCanvas(w, rows.length);
  const ctx = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) px(ctx, i, j, 1, 1, pal[ch]); }));
  return c;
}

// Upright plane anchored at its bottom-centre.
function spritePlane(tex, cw, ch, height) {
  const geo = new THREE.PlaneGeometry(height * cw / ch, height);
  geo.translate(0, height / 2, 0);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5 });
  return new THREE.Mesh(geo, mat);
}

function basic(tex, color) {
  return new THREE.MeshBasicMaterial(tex ? { map: tex } : { color });
}

// ---------- pixel art ----------
const K = '#2a1c18';

function woodCanvas(w, h, base, dark, light, plank, seed) {
  const r = rng(seed);
  const c = makeCanvas(w, h), ctx = c.getContext('2d');
  px(ctx, 0, 0, w, h, base);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = r();
      if (v < 0.06) px(ctx, x, y, 1 + (r() * 3 | 0), 1, dark);
      else if (v < 0.09) px(ctx, x, y, 1 + (r() * 2 | 0), 1, light);
    }
    if (y % plank === plank - 1) px(ctx, 0, y, w, 1, dark);
  }
  return c;
}

function beltCanvas() {
  const c = makeCanvas(8, 8), ctx = c.getContext('2d');
  px(ctx, 0, 0, 8, 8, '#8d939a');
  px(ctx, 0, 0, 1, 8, '#4a4f55');
  px(ctx, 1, 0, 1, 8, '#b9bfc5');
  px(ctx, 0, 0, 8, 1, '#6c7177');
  px(ctx, 0, 7, 8, 1, '#6c7177');
  return c;
}

function floorCanvas() {
  const c = makeCanvas(16, 16), ctx = c.getContext('2d');
  px(ctx, 0, 0, 16, 16, '#2b2420');
  px(ctx, 0, 0, 8, 8, '#352c26');
  px(ctx, 8, 8, 8, 8, '#352c26');
  px(ctx, 0, 0, 16, 1, '#221c19');
  px(ctx, 0, 0, 1, 16, '#221c19');
  return c;
}

function wallCanvas() {
  const W = 288, H = 72, TOP = 24, r = rng(7);
  const c = makeCanvas(W, H + TOP), ctx = c.getContext('2d');
  // ceiling paneling + beam above the wall proper
  px(ctx, 0, 0, W, TOP, '#241813');
  for (let x = 0; x < W; x += 12) px(ctx, x, 0, 1, TOP - 4, '#1b120e');
  px(ctx, 0, TOP - 5, W, 5, '#5a3c2a'); px(ctx, 0, TOP - 5, W, 1, '#74503a'); px(ctx, 0, TOP - 1, W, 1, '#1b120e');
  ctx.translate(0, TOP);
  px(ctx, 0, 0, W, H, '#3a2922');
  for (let i = 0; i < 900; i++) px(ctx, r() * W | 0, r() * H | 0, 1, 1, r() < 0.5 ? '#35251f' : '#402e26');
  // wainscot
  px(ctx, 0, 46, W, 26, '#2a1d17');
  px(ctx, 0, 46, W, 1, '#5a3c2a');
  for (let x = 0; x < W; x += 9) px(ctx, x, 47, 1, 25, '#22170f');
  // shelves with bottles and cups
  const shelf = (x0, x1, y) => {
    px(ctx, x0, y, x1 - x0, 2, '#7a5236');
    px(ctx, x0, y + 2, x1 - x0, 1, '#22170f');
    let x = x0 + 2;
    while (x < x1 - 6) {
      const kind = r();
      if (kind < 0.55) { // bottle
        const bw = 3 + (r() * 2 | 0), bh = 7 + (r() * 5 | 0);
        const col = ['#2f6b45', '#8a5a1e', '#e8e2d2', '#5b2a2a', '#3f5b7a'][r() * 5 | 0];
        px(ctx, x, y - bh, bw, bh, K);
        px(ctx, x + 1, y - bh + 1, bw - 2, bh - 1, col);
        px(ctx, x + 1, y - bh - 2, Math.max(1, bw - 2), 2, K);
        x += bw + 1 + (r() * 2 | 0);
      } else { // tea cup / coffee cup
        px(ctx, x, y - 4, 5, 4, K);
        px(ctx, x + 1, y - 3, 3, 3, r() < 0.5 ? '#e8e2d2' : '#b84a3a');
        x += 7;
      }
    }
  };
  shelf(20, 100, 24); shelf(20, 100, 38);
  shelf(188, 268, 24); shelf(188, 268, 38);
  // noren curtain
  const nx = 118, ny = 2, nw = 52, nh = 18;
  px(ctx, nx - 2, ny, nw + 4, 2, '#7a5236');
  px(ctx, nx, ny + 2, nw, nh, '#27406b');
  for (let i = 1; i < 4; i++) px(ctx, nx + i * 13, ny + 6, 1, nh - 4, '#1b2d4d');
  // emblem: a little fish
  const fx = nx + 18, fy = ny + 7;
  px(ctx, fx + 2, fy, 10, 1, '#e8e2d2'); px(ctx, fx, fy + 1, 14, 3, '#e8e2d2'); px(ctx, fx + 2, fy + 4, 10, 1, '#e8e2d2');
  px(ctx, fx + 14, fy, 2, 1, '#e8e2d2'); px(ctx, fx + 14, fy + 4, 2, 1, '#e8e2d2'); px(ctx, fx + 13, fy + 2, 2, 1, '#e8e2d2');
  px(ctx, fx + 2, fy + 2, 1, 1, '#27406b');
  // paper lanterns
  const lantern = (x, y) => {
    px(ctx, x + 3, y - 3, 1, 3, K);
    px(ctx, x + 1, y, 6, 1, K);
    px(ctx, x, y + 1, 8, 9, '#c0392b');
    px(ctx, x, y + 3, 8, 1, '#8a251e'); px(ctx, x, y + 6, 8, 1, '#8a251e');
    px(ctx, x + 2, y + 1, 1, 9, '#e0603f');
    px(ctx, x + 1, y + 10, 6, 1, K);
    px(ctx, x + 3, y + 11, 2, 2, '#e3b04b');
  };
  lantern(6, 6); lantern(274, 6);
  return c;
}

const CHEF_PAL = {
  k: K, w: '#f3efe6', g: '#cfc8bb', h: '#1c1512', s: '#b27a52', S: '#8a5a3a', d: '#2a1d17',
  e: '#1a1414', m: '#f3efe6', r: '#b8352b', R: '#8a251e', b: '#2f4570', B: '#213256',
};
// The itamae is Surya Ganguli: short dark hair, mustache and goatee, smiling, in a
// twisted hachimaki headband knotted on his left (viewer's right).
// Rows are left halves, mirrored to 24 px; the knot is added after mirroring.
const CHEF_HALF = [
  '........kkkk', '......kkhhhh', '.....khhhhhh', '.....khhhhhh',
  '....kwwwwwww', '....kwgwwwgw', '.....kSsssss',
  '.....kssssss', '.....ksssess', '.....ksssess',
  '.....kssssss', '.....kSsssdd', '......kSsssm', '......kSsssd', '.......kkSdd', '.........kss',
  '.....kkkkwrr', '...kkwwwwwrr', '..kwwwwwwwRr', '.kwwwwwwwwwr', '.kwwwwwwwwww',
  '.kwwgwwbbbbb', 'kwwwgwwbBbbb', 'kwwwgwwbbbbb', 'kwwwgwwbbbbb', 'kwwwgwkbbbbb',
  'kwwwgwkbbbbb', 'kSsskwkbbbbb', 'kSsskwkbbbbb', '.kkk.kkbbbbb', '.....kbbbbbb',
  '.....kbbbbbb', '.....kbBbbbb', '.....kbbbbbb', '.....kkkkkkk',
];
function mirrorRows(rows) { return rows.map((r) => r + [...r].reverse().join('')); }
function paint(rows, r, c, ch) { rows[r] = rows[r].slice(0, c) + ch + rows[r].slice(c + 1); }
const CHEF = mirrorRows(CHEF_HALF);
// knot and two loose tails hanging past the side of the head
[[4, 19, 'w'], [5, 19, 'w'], [4, 20, 'w'], [4, 21, 'k'], [5, 20, 'g'], [5, 21, 'w'], [5, 22, 'k'],
 [6, 20, 'k'], [6, 21, 'w'], [6, 22, 'k'], [7, 21, 'k'], [7, 22, 'w'], [7, 23, 'k'], [8, 22, 'k'], [8, 23, 'k']]
  .forEach(([r, c, ch]) => paint(CHEF, r, c, ch));
const EYE_ROW = CHEF.findIndex((r) => r.includes('e'));
const CHEF_BLINK = CHEF.map((row, i) => (i === EYE_ROW ? row.replace(/e/g, 's') : row));

function plate(ctx, rim, under) {
  px(ctx, 1, 11, 14, 1, K);
  px(ctx, 0, 12, 16, 1, rim);
  px(ctx, 1, 13, 14, 1, under);
  px(ctx, 3, 14, 10, 1, K);
}

const PLATES = { salmon: ['#3f6fb5', '#2c4f85'], tuna: ['#c9a227', '#9b7a16'], maki: ['#d7d2c8', '#a9a397'], tamago: ['#3c8a5a', '#2a6341'] };

function sushiCanvas(kind, eaten) {
  const c = makeCanvas(16, 15), ctx = c.getContext('2d');
  if (eaten) { // just the empty plate, with a couple of rice grains left behind
    plate(ctx, ...PLATES[kind]);
    px(ctx, 6, 10, 1, 1, '#f3efe6'); px(ctx, 9, 10, 1, 1, '#f3efe6');
    return c;
  }
  const rice = '#f3efe6', riceShade = '#d8d2c4';
  if (kind === 'salmon' || kind === 'tuna') {
    const [fish, stripe, plateA, plateB] = kind === 'salmon'
      ? ['#f08a5d', '#ffd2b5', '#3f6fb5', '#2c4f85']
      : ['#c7353f', '#e86a6f', '#c9a227', '#9b7a16'];
    px(ctx, 3, 6, 10, 5, K); px(ctx, 4, 7, 8, 3, rice); px(ctx, 4, 9, 8, 1, riceShade);
    px(ctx, 2, 3, 12, 4, K); px(ctx, 3, 3, 10, 3, fish); px(ctx, 1, 4, 1, 2, K); px(ctx, 14, 4, 1, 2, K);
    px(ctx, 2, 4, 12, 2, fish);
    for (let x = 4; x < 13; x += 3) px(ctx, x, 3, 1, 3, stripe);
    plate(ctx, plateA, plateB);
  } else if (kind === 'maki') {
    for (const ox of [1, 8]) {
      px(ctx, ox, 4, 7, 7, K);
      px(ctx, ox + 1, 5, 5, 5, '#1f3b2a');
      px(ctx, ox + 2, 6, 3, 3, rice);
      px(ctx, ox + 3, 7, 1, 1, ox === 1 ? '#7fb24a' : '#f08a5d');
    }
    plate(ctx, '#d7d2c8', '#a9a397');
  } else { // tamago
    px(ctx, 3, 7, 10, 4, K); px(ctx, 4, 8, 8, 2, rice);
    px(ctx, 2, 3, 12, 5, K); px(ctx, 3, 4, 10, 3, '#f2c94c'); px(ctx, 3, 4, 10, 1, '#f7dd85');
    px(ctx, 7, 3, 2, 8, '#1f3b2a');
    plate(ctx, '#3c8a5a', '#2a6341');
  }
  return c;
}

function coffeeCanvas(frame, empty) {
  const c = makeCanvas(16, 19), ctx = c.getContext('2d');
  if (!empty) {
    const steam = 'rgba(235,235,235,0.9)';
    const sx = frame ? [6, 7, 6, 5, 6] : [8, 7, 8, 9, 8];
    sx.forEach((x, i) => px(ctx, x, 1 + i, 1, 1, steam));
    sx.forEach((x, i) => px(ctx, x + 3, 2 + i, 1, 1, steam));
  }
  px(ctx, 3, 7, 10, 9, K);
  px(ctx, 4, 8, 8, 1, empty ? '#e2dbce' : '#5a3620');
  px(ctx, 4, 9, 8, 6, '#f3efe6');
  px(ctx, 4, 13, 8, 2, '#d8d2c4');
  px(ctx, 13, 9, 2, 1, K); px(ctx, 14, 10, 1, 3, K); px(ctx, 13, 12, 2, 1, K);
  px(ctx, 1, 16, 14, 1, K); px(ctx, 0, 17, 16, 1, '#e8e2d2'); px(ctx, 2, 18, 12, 1, K);
  return c;
}

// ---- seated customers: side profiles facing right (mirrored to face left) ----
const SEAT_BODY = [
  '....kcccccck....', '...kccccccccck..', '...kcCcccccccck.', '...kcCccccsssk..', '...kcCcccckkk...',
  '...kcCccccck....', '...kcCcccccck...', '...kkpppppppppk.', '....kpppppppppk.', '....kkkkkkkpPk..',
  '..........kpPk..', '..........kpPk..', '..........kpPk..', '..........kpPk..', '..........kpPk..',
  '..........kpPk..', '..........kpPk..', '..........kooook',
];
const SEAT_PHONE_ARMS = ['...kcCcccccsqqk.', '...kcCccccsskk..', '...kcCcccckk....']; // hands holding a lit phone
const HEAD_HENRY = [ // curly brown/auburn hair, full beard and mustache
  '................', '................', '...kkkkkkkk.....', '.kkHhHHHhHHkk...', '.kHHHhHHhHHHHk..',
  '.kHHhHHHsssssk..', '.kHHHHHssssesk..', '..kHHHhsssssssk.', '..kHHHSssBBBBk..', '..kHHBBBBBBmBk..',
  '...kBBBBBBBBk...', '....kBBBBBBk....', '.....kkSSk......',
];
const HEAD_MASON = [ // short blonde hair, clean-shaven
  '.....kkkkk......', '...kkHHhHHkk....', '..kHHHHHhHHHk...', '..kHHhHHHHHHHk..', '..kHHHhHHHHHHk..',
  '..kHHHHHsssssk..', '..kHHHHssssesk..', '..kHHhssssssssk.', '..kHHSsssssssk..', '...kSSssssmssk..',
  '...kSsssssssk...', '....kkSsssk.....', '.....kkSSk......',
];
const HEAD_ANDREA = [ // Andrea Montanari: dark curly hair, wire-rim glasses, smiling, eyes down at his phone
  '................', '...kk.kk.k......', '..kHHkHHkHk.....', '.kHHhHHHhHHk....', '.kHhHHhHHHhHk...',
  '.kHHHHHHssssk...', '.kHhHHsGGGGGGk..', '..kHHHssGkksGsk.', '..kHHSssGGGGGsk.', '..kHHSssssssssk.',
  '...kHSssttttsk..', '....kkSsssssk...', '.....kkSSk......',
];
const SKIN = { k: K, s: '#e3ad84', S: '#b98060', e: '#1a1414', m: '#8c4a3c', o: '#1a1414' };
const PAL_HENRY = { ...SKIN, H: '#6e3b22', h: '#8f5230', B: '#5e3420', c: '#3d5a4a', C: '#2c4236', p: '#2b2f3a', P: '#1f222a' };
const PAL_MASON = { ...SKIN, H: '#d9b45a', h: '#b8913a', c: '#7a3b3b', C: '#5a2a2a', p: '#33384a', P: '#252937' };
const PAL_ANDREA = { ...SKIN, s: '#e6b48e', S: '#bf8a66', H: '#1f1714', h: '#3a2a22', G: '#9aa1a8', t: '#f3efe6',
  c: '#22304a', C: '#18223a', p: '#3a3a40', P: '#2a2a30', q: '#bfe3ff' };
function seatedRows(head, phone) {
  const body = SEAT_BODY.slice();
  if (phone) body.splice(2, 3, ...SEAT_PHONE_ARMS);
  return head.concat(body);
}
function flipRows(rows) { return rows.map((r) => [...r].reverse().join('')); }
function bubbleCanvas(dots) { // speech bubble with 1-3 dots, tail at bottom-left
  const c = makeCanvas(13, 9), ctx = c.getContext('2d');
  px(ctx, 1, 0, 11, 1, K); px(ctx, 0, 1, 13, 5, K); px(ctx, 1, 6, 11, 1, K);
  px(ctx, 1, 1, 11, 5, '#f3efe6');
  px(ctx, 2, 7, 2, 1, K); px(ctx, 2, 8, 1, 1, K); px(ctx, 3, 6, 1, 1, '#f3efe6');
  for (let i = 0; i < dots; i++) px(ctx, 3 + i * 3, 3, 1, 1, K);
  return c;
}

function stoolCanvas() {
  const c = makeCanvas(14, 18), ctx = c.getContext('2d');
  px(ctx, 0, 0, 14, 4, K); px(ctx, 1, 1, 12, 2, '#8a251e'); px(ctx, 1, 1, 12, 1, '#b8352b');
  px(ctx, 6, 4, 2, 12, '#6c7177'); px(ctx, 6, 4, 1, 12, '#b9bfc5');
  px(ctx, 2, 16, 10, 2, K);
  return c;
}

function wheelCanvas() {
  const c = makeCanvas(12, 12), ctx = c.getContext('2d');
  const rows = ['....kkkk....', '..kkggggkk..', '.kggkggkggk.', '.kgggkkgggk.', 'kgkgggggkgkk',
    'kggkkkkkkggk', 'kggkkkkkkggk', 'kkgkgggggkgk', '.kgggkkgggk.', '.kggkggkggk.', '..kkggggkk..', '....kkkk....'];
  const pal = { k: '#1d1715', g: '#6b6f74' };
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) px(ctx, i, j, 1, 1, pal[ch]); }));
  return c;
}

// ---------- science panels beside the chef ----------
function hsv(h, sat, v) { // h in turns
  const f = (n) => { const k = (n + h * 6) % 6; return v - v * sat * Math.max(0, Math.min(k, 4 - k, 1)); };
  return `rgb(${Math.round(f(5) * 255)},${Math.round(f(3) * 255)},${Math.round(f(1) * 255)})`;
}
// QFT on Z/8Z of (|x0> + |x0+4>)/sqrt(2). One pixel per basis state;
// brightness = |amplitude| (relative to the largest, 1/sqrt 2), hue = phase (0 = red).
const QFT_N = 8;
function qftAmplitudes(x0) {
  const inp = Array.from({ length: QFT_N }, () => [0, 0]);
  inp[x0 % QFT_N][0] += Math.SQRT1_2;
  inp[(x0 + 4) % QFT_N][0] += Math.SQRT1_2;
  const out = Array.from({ length: QFT_N }, (_, k) => { // (F psi)_k = 1/sqrt(N) sum_x e^{2 pi i x k / N} psi_x
    let re = 0, im = 0;
    for (let x = 0; x < QFT_N; x++) {
      const a = 2 * Math.PI * x * k / QFT_N;
      re += inp[x][0] * Math.cos(a) - inp[x][1] * Math.sin(a);
      im += inp[x][0] * Math.sin(a) + inp[x][1] * Math.cos(a);
    }
    return [re / Math.sqrt(QFT_N), im / Math.sqrt(QFT_N)];
  });
  return { inp, out };
}
function drawAmps(ctx, amps, x, y, tickX) { // a column: |0> at the top ... |7> at the bottom
  amps.forEach(([re, im], k) => {
    const mag = Math.hypot(re, im) / Math.SQRT1_2;
    const phase = ((Math.atan2(im, re) / (2 * Math.PI)) + 1) % 1;
    px(ctx, x, y + k, 1, 1, mag < 1e-6 ? '#0b0d12' : hsv(phase, 1, Math.min(1, mag)));
    px(ctx, tickX, y + k, 1, 1, k % 2 ? '#1c2230' : '#2a3244'); // slot tick beside each basis state
  });
}
const PIX_FONT = { // 5 rows tall
  Q: ['.##.', '#..#', '#..#', '#.#.', '.#.#'],
  F: ['###', '#..', '##.', '#..', '#..'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
};
function pixText(ctx, text, x, y, color) {
  for (const ch of text) {
    const g = PIX_FONT[ch];
    g.forEach((row, j) => [...row].forEach((c, i) => { if (c === '#') px(ctx, x + i, y + j, 1, 1, color); }));
    x += g[0].length + 1;
  }
}
function wire(ctx, x0, x1, y, color) { px(ctx, x0, y, x1 - x0 + 1, 1, color); } // plain horizontal line
// input column -> [QFT] -> output column
function qftCanvas(c, x0) {
  const ctx = c.getContext('2d');
  const { inp, out } = qftAmplitudes(x0);
  px(ctx, 0, 0, 32, 14, '#10131a');
  drawAmps(ctx, inp, 3, 3, 2);
  wire(ctx, 5, 8, 7, '#5d6678');
  px(ctx, 9, 3, 15, 9, '#8a93a6');  // box border
  px(ctx, 10, 4, 13, 7, '#1a2030'); // box fill
  pixText(ctx, 'QFT', 11, 5, '#e8e2d2');
  wire(ctx, 24, 27, 7, '#5d6678');
  drawAmps(ctx, out, 29, 3, 30);
  return c;
}
// Three randomly placed 2D Gaussians whose common variance shrinks; the image is their sum.
const GAUSS_W = 32, GAUSS_H = 24;
const MAGMA = [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99], [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]];
function cmap(v) {
  const x = Math.min(0.9999, Math.max(0, v)) * (MAGMA.length - 1), i = Math.floor(x), f = x - i;
  const a = MAGMA[i], b = MAGMA[i + 1];
  return [0, 1, 2].map((j) => Math.round(a[j] + (b[j] - a[j]) * f));
}
function gaussCanvas(c, centers, sigma) {
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(GAUSS_W, GAUSS_H);
  const vals = new Float32Array(GAUSS_W * GAUSS_H);
  let mx = 0;
  for (let y = 0; y < GAUSS_H; y++) for (let x = 0; x < GAUSS_W; x++) {
    let v = 0;
    for (const [cx, cy] of centers) v += Math.exp(-((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) / (2 * sigma * sigma));
    vals[y * GAUSS_W + x] = v; mx = Math.max(mx, v);
  }
  for (let i = 0; i < vals.length; i++) {
    const [r, g, b] = cmap(vals[i] / mx);
    img.data.set([r, g, b, 255], i * 4);
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Overlap matrix of 10 replicas drawn from a Ruelle probability cascade (RPC).
// Parameters follow the SK model just below T_c = 1 (h = 0): Parisi's q(x) = x/2 for
// x <= x_max = 2 q_EA, with q_EA ~ tau = 1 - T. The continuous q(x) is discretised into
// RPC_K levels: m_l = x_max * l / K, q_l = q(m_l) = m_l / 2, so P(q_ab >= q_l) = 1 - m_l.
const SK_T = 0.7, SK_TAU = 1 - SK_T, RPC_K = 5, RPC_N = 10;
const RPC_M = Array.from({ length: RPC_K }, (_, i) => 2 * SK_TAU * (i + 1) / RPC_K);
const RPC_Q = RPC_M.map((m) => m / 2);
// Sequential Chinese-restaurant draw of a PD(alpha, 0) partition of n items; labels in order of appearance.
function crpLabels(n, alpha) {
  const labels = [], sizes = [];
  for (let i = 0; i < n; i++) {
    let u = Math.random() * i, j = 0; // total mass = sum_j (n_j - alpha) + K alpha = i
    for (; j < sizes.length; j++) { u -= sizes[j] - alpha; if (u < 0) break; }
    if (i === 0 || j === sizes.length) { labels.push(sizes.length); sizes.push(1); }
    else { labels.push(j); sizes[j]++; }
  }
  return labels;
}
// Finest level ~ PD(m_K); each coarser level coagulates the blocks below it with
// PD(m_l / m_{l+1}), which by Pitman's coagulation identity has marginal PD(m_l).
function sampleRPC() {
  const lev = new Array(RPC_K);
  lev[RPC_K - 1] = crpLabels(RPC_N, RPC_M[RPC_K - 1]);
  for (let l = RPC_K - 2; l >= 0; l--) {
    const fine = lev[l + 1], blocks = crpLabels(Math.max(...fine) + 1, RPC_M[l] / RPC_M[l + 1]);
    lev[l] = fine.map((b) => blocks[b]);
  }
  // order replicas along the tree so the ultrametric blocks sit on the diagonal
  const order = [...Array(RPC_N).keys()].sort((a, b) => {
    for (let l = 0; l < RPC_K; l++) if (lev[l][a] !== lev[l][b]) return lev[l][a] - lev[l][b];
    return a - b;
  });
  return order.map((a) => order.map((b) => {
    if (a === b) return RPC_Q[RPC_K - 1]; // self-overlap of a pure state, q_EA
    let q = 0;
    for (let l = 0; l < RPC_K && lev[l][a] === lev[l][b]; l++) q = RPC_Q[l];
    return q;
  }));
}
function overlapCanvas(c, Q) {
  const ctx = c.getContext('2d'), qmax = RPC_Q[RPC_K - 1];
  Q.forEach((row, i) => row.forEach((q, j) => {
    const [r, g, b] = cmap(q / qmax);
    px(ctx, j, i, 1, 1, `rgb(${r},${g},${b})`);
  }));
  return c;
}

// ---------- chalk text ----------
function cleanTeX(s) {
  return (s || '')
    .replace(/\\textit\{([^}]*)\}/g, '$1')
    .replace(/\\textbf\{([^}]*)\}/g, '$1')
    .replace(/\\emph\{([^}]*)\}/g, '$1')
    .replace(/``/g, '“')
    .replace(/''/g, '”')
    .replace(/\\%/g, '%')
    .replace(/\\pm/g, '±')
    .replace(/\\times/g, '×')
    .replace(/\$/g, '')
    .replace(/\\[a-zA-Z]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function wrap(ctx, text, maxW) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

const CHALK_FONT = '"Patrick Hand", "Comic Sans MS", cursive';
const BOARD_PX = [2048, 1408];

function boardCanvas(pub, seed) {
  const [W, H] = BOARD_PX, r = rng(seed);
  const c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.fillStyle = '#22362d'; ctx.fillRect(0, 0, W, H);
  // smudges
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.012 + r() * 0.025})`;
    ctx.beginPath();
    ctx.ellipse(r() * W, r() * H, 60 + r() * 220, 20 + r() * 70, r() * Math.PI, 0, TAU);
    ctx.fill();
  }
  const M = 96, maxW = W - 2 * M;
  const title = cleanTeX(pub.title);
  const meta = [pub.venue, pub.year && !String(pub.venue || '').includes(pub.year) ? pub.year : null].filter(Boolean).join(' · ');
  const abs = cleanTeX(pub.abstract);
  // Fit: shrink the body font until everything fits.
  let size = 50, layout;
  for (; size >= 22; size -= 2) {
    const tSize = Math.round(size * 1.55);
    ctx.font = `${tSize}px ${CHALK_FONT}`;
    const tLines = wrap(ctx, title, maxW);
    ctx.font = `${size}px ${CHALK_FONT}`;
    const bLines = abs ? wrap(ctx, abs, maxW) : [];
    const total = tLines.length * tSize * 1.12 + size * 1.9 + (meta ? size * 1.3 : 0) + bLines.length * size * 1.28;
    layout = { tSize, tLines, bLines };
    if (total <= H - 2 * M + 20) break;
  }
  const chalk = (alpha) => `rgba(244,241,232,${alpha})`;
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(244,241,232,0.35)';
  ctx.shadowBlur = 3;
  let y = M - 10;
  ctx.font = `${layout.tSize}px ${CHALK_FONT}`;
  ctx.fillStyle = chalk(0.97);
  for (const l of layout.tLines) { ctx.fillText(l, M, y); y += layout.tSize * 1.12; }
  y += size * 0.25;
  if (meta) {
    ctx.font = `${Math.round(size * 0.95)}px ${CHALK_FONT}`;
    ctx.fillStyle = '#e9c46a';
    ctx.fillText(meta, M, y);
    y += size * 1.3;
  }
  // underline squiggle
  ctx.strokeStyle = chalk(0.6); ctx.lineWidth = 4; ctx.beginPath();
  for (let x = M; x < W - M; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.05) * 3);
  ctx.stroke();
  y += size * 0.65;
  ctx.font = `${size}px ${CHALK_FONT}`;
  ctx.fillStyle = chalk(0.9);
  for (const l of layout.bLines) { ctx.fillText(l, M, y); y += size * 1.28; }
  return c;
}

// Chalk scribble for the upper-left wall: |HgH> followed by three question marks.
function scribbleCanvas() {
  const c = makeCanvas(640, 200), ctx = c.getContext('2d'), r = rng(77);
  const chalk = 'rgba(240,238,228,0.9)';
  ctx.fillStyle = chalk; ctx.strokeStyle = chalk;
  ctx.shadowColor = 'rgba(240,238,228,0.4)'; ctx.shadowBlur = 3;
  ctx.textBaseline = 'alphabetic';
  ctx.font = `110px ${CHALK_FONT}`;
  const base = 140;
  let x = 24;
  for (const ch of ['|', 'H', 'g', 'H']) {
    ctx.save();
    ctx.translate(x, base + (r() - 0.5) * 6);
    ctx.rotate((r() - 0.5) * 0.08);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    x += ctx.measureText(ch).width + (ch === '|' ? 10 : 6);
  }
  // ket bracket drawn by hand (the chalk font has no angle bracket)
  ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x + 4, base - 84); ctx.lineTo(x + 30, base - 38); ctx.lineTo(x + 4, base + 8); ctx.stroke();
  x += 70;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(x, base - 4 + (r() - 0.5) * 10);
    ctx.rotate((r() - 0.5) * 0.3);
    ctx.font = `${100 + (r() * 16 | 0)}px ${CHALK_FONT}`;
    ctx.fillText('?', 0, 0);
    ctx.restore();
    x += 50;
  }
  chalkify(ctx, c, r, 2600);
  return c;
}

// Knock random specks out of chalk strokes so they read as chalk, not clean ink.
function chalkify(ctx, c, r, n) {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.shadowBlur = 0;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.6})`;
    ctx.fillRect(r() * c.width, r() * c.height, 1 + r() * 2, 1 + r() * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
}
// Hand-drawn glyphs the chalk font lacks. Coordinates are in units of the font size,
// relative to (x, baseline); each returns its advance width.
const CHALK_GLYPHS = {
  sum(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x + 0.62 * s, y - 0.8 * s); ctx.lineTo(x, y - 0.8 * s); ctx.lineTo(x + 0.34 * s, y - 0.39 * s);
    ctx.lineTo(x, y + 0.02 * s); ctx.lineTo(x + 0.64 * s, y + 0.02 * s); ctx.stroke();
    return 0.72 * s;
  },
  ell(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y - 0.1 * s);
    ctx.bezierCurveTo(x + 0.36 * s, y - 0.36 * s, x + 0.36 * s, y - 0.86 * s, x + 0.19 * s, y - 0.82 * s);
    ctx.bezierCurveTo(x + 0.02 * s, y - 0.78 * s, x + 0.05 * s, y - 0.12 * s, x + 0.34 * s, y - 0.02 * s);
    ctx.stroke();
    return 0.42 * s;
  },
  phi(ctx, x, y, s) {
    ctx.beginPath(); ctx.ellipse(x + 0.3 * s, y - 0.3 * s, 0.24 * s, 0.22 * s, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 0.3 * s, y - 0.76 * s); ctx.lineTo(x + 0.3 * s, y + 0.2 * s); ctx.stroke();
    return 0.64 * s;
  },
  forall(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y - 0.72 * s); ctx.lineTo(x + 0.3 * s, y + 0.02 * s); ctx.lineTo(x + 0.6 * s, y - 0.72 * s); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 0.12 * s, y - 0.38 * s); ctx.lineTo(x + 0.48 * s, y - 0.38 * s); ctx.stroke();
    return 0.7 * s;
  },
  bra(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x + 0.3 * s, y - 0.8 * s); ctx.lineTo(x + 0.06 * s, y - 0.33 * s); ctx.lineTo(x + 0.3 * s, y + 0.14 * s); ctx.stroke();
    return 0.4 * s;
  },
  in(ctx, x, y, s) { // set membership
    ctx.beginPath(); ctx.moveTo(x + 0.52 * s, y - 0.6 * s); ctx.lineTo(x + 0.27 * s, y - 0.6 * s);
    ctx.quadraticCurveTo(x + 0.03 * s, y - 0.6 * s, x + 0.03 * s, y - 0.33 * s);
    ctx.quadraticCurveTo(x + 0.03 * s, y - 0.06 * s, x + 0.27 * s, y - 0.06 * s); ctx.lineTo(x + 0.52 * s, y - 0.06 * s);
    ctx.moveTo(x + 0.05 * s, y - 0.33 * s); ctx.lineTo(x + 0.46 * s, y - 0.33 * s); ctx.stroke();
    return 0.62 * s;
  },
  ket(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x + 0.04 * s, y - 0.8 * s); ctx.lineTo(x + 0.28 * s, y - 0.33 * s); ctx.lineTo(x + 0.04 * s, y + 0.14 * s); ctx.stroke();
    return 0.42 * s;
  },
};
// Tiny chalk-math typesetter. A run is a list of tokens:
//   'text'           plain text in the chalk font
//   {g: 'phi'}       a hand-drawn glyph
//   {sub, sup}       stacked sub/superscripts (runs) attached to the previous token
//   {limits: [above, op, below]}  big operator with centred limits
//   {space: em}
function chalkRun(ctx, run, x, y, size, draw, r) {
  const x0 = x;
  for (const tok of run) {
    const jitter = draw ? (r() - 0.5) * 0.06 * size : 0;
    if (typeof tok === 'string') {
      ctx.font = `${size}px ${CHALK_FONT}`;
      if (draw) ctx.fillText(tok, x, y + jitter);
      x += ctx.measureText(tok).width + size * 0.04;
    } else if (tok.g) {
      ctx.lineWidth = Math.max(2, size * 0.075);
      if (draw) x += CHALK_GLYPHS[tok.g](ctx, x, y + jitter, size);
      else x += CHALK_GLYPHS[tok.g]({ beginPath() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {}, quadraticCurveTo() {}, ellipse() {}, stroke() {} }, x, y, size);
    } else if (tok.space) {
      x += tok.space * size;
    } else if (tok.sub || tok.sup) {
      const ss = size * 0.55;
      const wSup = tok.sup ? chalkRun(ctx, tok.sup, x, y - size * 0.5, ss, draw, r) : 0;
      const wSub = tok.sub ? chalkRun(ctx, tok.sub, x, y + size * 0.28, ss, draw, r) : 0;
      x += Math.max(wSup, wSub) + size * 0.06;
    } else if (tok.limits) {
      const [above, op, below] = tok.limits, big = size * 1.35, ls = size * 0.55;
      const wOp = chalkRun(ctx, op, 0, 0, big, false, r);
      const wA = chalkRun(ctx, above, 0, 0, ls, false, r), wB = chalkRun(ctx, below, 0, 0, ls, false, r);
      const w = Math.max(wOp, wA, wB);
      if (draw) {
        chalkRun(ctx, op, x + (w - wOp) / 2, y + size * 0.15, big, true, r);
        chalkRun(ctx, above, x + (w - wA) / 2, y - big * 0.92, ls, true, r);
        chalkRun(ctx, below, x + (w - wB) / 2, y + size * 0.15 + ls * 1.15, ls, true, r);
      }
      x += w + size * 0.15;
    }
  }
  return x - x0;
}
// Right-wall scribble (the mesh is tilted to run diagonally across the wall):
//   sum_{l=1}^{2j} (-1)^{j-a} <j,a+1; j,-a | l,1> T_{l1} phi(0) |0> = 0
//                                                    forall j in 1, 2, ...
const EQ_CANVAS = [2100, 420];
function equationCanvas() {
  const c = makeCanvas(...EQ_CANVAS), ctx = c.getContext('2d'), r = rng(91);
  const chalk = 'rgba(240,238,228,0.9)';
  ctx.fillStyle = chalk; ctx.strokeStyle = chalk;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(240,238,228,0.4)'; ctx.shadowBlur = 3;
  ctx.textBaseline = 'alphabetic';
  const sum = [{ limits: [['2j'], [{ g: 'sum' }], [{ g: 'ell' }, '=1']] }];
  const coeff = [
    '(-1)', { sup: ['j-a'] }, { space: 0.06 },
    { g: 'bra' }, 'j,a+1;', { space: 0.06 }, 'j,-a', { space: 0.06 }, '|', { space: 0.04 }, { g: 'ell' }, ',1', { g: 'ket' },
  ];
  const line2 = [
    'T', { sub: [{ g: 'ell' }, '1'] }, { space: 0.08 },
    { g: 'phi' }, '(0)', { space: 0.1 },
    '|', '0', { g: 'ket' }, { space: 0.25 },
    '=', { space: 0.1 }, '0',
  ];
  const quant = [{ g: 'forall' }, 'j', { space: 0.1 }, { g: 'in' }, { space: 0.08 }, '1,', { space: 0.1 }, '2,', { space: 0.1 }, '...'];
  const run = sum.concat(coeff, [{ space: 0.12 }], line2);
  let fs = 96, w = chalkRun(ctx, run, 0, 0, fs, false, r);
  if (w > c.width - 40) { fs *= (c.width - 40) / w; w = chalkRun(ctx, run, 0, 0, fs, false, r); }
  const x0 = (c.width - w) / 2;
  chalkRun(ctx, run, x0, 170, fs, true, r);
  const wq = chalkRun(ctx, quant, 0, 0, fs, false, r);
  chalkRun(ctx, quant, x0 + w - wq, 170 + fs * 1.75, fs, true, r); // second line, under the end
  chalkify(ctx, c, r, 9000);
  return c;
}

// ---------- TV screen shader ----------
const TV_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const TV_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uImg;
uniform float uHasImg, uA, uSeed, uBright, uScan;
uniform vec2 uRes;
uniform vec4 uUV;
// Integer hash (pcg3d, Jarzynski & Olano 2020): no visible structure, unlike sin-based hashes.
uvec3 pcg3d(uvec3 v){
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 unit3(uvec3 v){ return (vec3(v >> 8u) + 0.5) / 16777216.0; } // uniform on (0, 1)
// Three independent N(0, 1) samples per cell via Box-Muller; the seed is mixed in, not added to the coordinate.
vec3 gauss3(vec2 cell){
  uint sd = uint(uSeed);
  uvec2 c = uvec2(cell);
  vec3 a = unit3(pcg3d(uvec3(c, sd)));
  vec3 b = unit3(pcg3d(uvec3(c, sd ^ 0x9E3779B9u)));
  float r1 = sqrt(-2.0 * log(a.x)), r2 = sqrt(-2.0 * log(a.y));
  return vec3(r1 * cos(6.2831853 * a.z), r1 * sin(6.2831853 * a.z), r2 * cos(6.2831853 * b.x));
}
void main(){
  vec2 cell = floor(vUv * uRes);
  // the image is sampled smoothly at its own resolution; uRes = image size, so noise is one sample per image pixel
  vec3 img = uHasImg > 0.5 ? texture2D(uImg, uUV.xy + vUv * uUV.zw).rgb * 2.0 - 1.0 : vec3(-1.0);
  vec3 n = gauss3(cell);
  // x_t = sqrt(1 - a_t) * image + sqrt(a_t) * noise
  vec3 x = sqrt(1.0 - uA) * img + sqrt(uA) * n;
  vec3 col = clamp(x * 0.5 + 0.5, 0.0, 1.0);
  col *= 1.0 - uScan * 0.06 * step(0.5, fract(cell.y * 0.5));
  gl_FragColor = vec4(col * uBright, 1.0);
}`;

// Choosing a TV's image: uniform, except each other TV already showing the same picture
// scales its weight by exp(-TV_REPEAT_PENALTY * k(d)), where d is that TV's distance along
// the track. TVs within TV_NEAR slots can be on screen together (k = 1); farther ones count less.
// Variants of one picture (files whose names share the word before the first "-", e.g.
// nighthawks.webp and nighthawks-henry-approved.png) count as the same picture.
// Repeats stay possible, just much rarer than chance.
const TV_REPEAT_PENALTY = 3, TV_NEAR = 3, TV_FAR_WEIGHT = 0.25;
function pictureGroup(src) {
  const name = String(src).split('/').pop().replace(/\.[^.]+$/, '').toLowerCase();
  return name.split('-')[0];
}
function pickImageIndex(n, others, group = (i) => i, rand = Math.random) { // others: [{ img, d }]
  const byGroup = new Map();
  for (const { img, d } of others) {
    if (img < 0) continue;
    const g = group(img);
    byGroup.set(g, (byGroup.get(g) || 0) + (d <= TV_NEAR ? 1 : TV_FAR_WEIGHT));
  }
  const p = Array.from({ length: n }, (_, i) => Math.exp(-TV_REPEAT_PENALTY * (byGroup.get(group(i)) || 0)));
  let u = rand() * p.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) { u -= p[i]; if (u < 0) return i; }
  return n - 1;
}

// Cosine schedule: f(t) = cos^2(((t/T + s) / (1 + s)) * pi/2), a_t = f(t) / f(0)
const newSeed = () => Math.floor(Math.random() * 16777216); // integer, exact as a float uniform
const DIFF_T = 2.0, DIFF_S = 0.008;
const fSched = (t) => Math.cos(((t / DIFF_T + DIFF_S) / (1 + DIFF_S)) * Math.PI / 2) ** 2;
const aSched = (t) => (t >= DIFF_T ? 0 : Math.max(0, fSched(Math.max(0, t)) / fSched(0)));

// ---------- sounds (synthesised with Web Audio, no files) ----------
let audio = null, noiseBuf = null;
function ac() {
  if (!audio) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio = new Ctx();
    noiseBuf = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (audio.state === 'suspended') audio.resume();
  return audio;
}
const SFX_VOLUME = 0.5; // master level for all sound effects
// Recorded clips (static/sounds). Decoded up front with an offline context so no audio
// starts before a click; silence at either end is trimmed and loudness evened out.
const clips = {};
function loadClips(urls) {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Off || !urls) return;
  const dec = new Off(1, 1, 44100);
  for (const [name, url] of Object.entries(urls)) {
    fetch(url).then((r) => r.arrayBuffer()).then((b) => dec.decodeAudioData(b)).then((buf) => {
      const d = buf.getChannelData(0);
      let peak = 0;
      for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
      if (!peak) return;
      const th = peak * 0.05;
      let a = 0, z = d.length - 1;
      while (a < z && Math.abs(d[a]) < th) a++;
      while (z > a && Math.abs(d[z]) < th) z--;
      const pad = 0.03, sr = buf.sampleRate;
      const offset = Math.max(0, a / sr - pad);
      const dur = Math.min(buf.duration, z / sr + pad) - offset;
      clips[name] = { buf, offset, dur, gain: SFX_VOLUME * Math.min(4, 0.6 / peak) };
    }).catch(() => {}); // fall back to the synthesised sound
  }
}
// Plays a clip and returns its (trimmed) length in seconds, or 0 if it isn't available.
function playClip(name) {
  const c = clips[name], a = c && ac();
  if (!a) return 0;
  const src = a.createBufferSource(), g = a.createGain();
  src.buffer = c.buf;
  g.gain.value = c.gain;
  src.connect(g); g.connect(a.destination);
  src.start(a.currentTime + 0.01, c.offset, c.dur);
  return c.dur;
}
function noiseBurst(a, out, t, dur, type, f0, f1, q, peak) {
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.02, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(out);
  src.start(t, Math.random() * 0.4); src.stop(t + dur + 0.02);
  return g;
}
function tone(a, out, t, dur, f0, f1, peak) {
  const o = a.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.02);
}
function playSip() { // airy slurp rising in pitch, with a flutter, then a small gulp
  const a = ac(); if (!a) return;
  const t = a.currentTime + 0.02, out = a.createGain();
  out.gain.value = 0.6 * SFX_VOLUME; out.connect(a.destination);
  const g = noiseBurst(a, out, t, 0.42, 'bandpass', 500, 1700, 3.5, 0.5);
  const lfo = a.createOscillator(), depth = a.createGain();
  lfo.frequency.value = 23; depth.gain.value = 0.25;
  lfo.connect(depth); depth.connect(g.gain);
  lfo.start(t); lfo.stop(t + 0.45);
  tone(a, out, t + 0.5, 0.12, 240, 90, 0.35);
}
function playChomp() { // three crunchy bites, then a gulp
  const a = ac(); if (!a) return;
  const t = a.currentTime + 0.02, out = a.createGain();
  out.gain.value = 0.7 * SFX_VOLUME; out.connect(a.destination);
  for (let k = 0; k < 3; k++) {
    const tb = t + k * 0.17 + Math.random() * 0.02;
    noiseBurst(a, out, tb, 0.08, 'lowpass', 1800, 500, 0.8, 0.6);
    noiseBurst(a, out, tb + 0.005, 0.05, 'bandpass', 3200, 2200, 2.0, 0.25);
    tone(a, out, tb, 0.06, 140, 70, 0.35);
  }
  tone(a, out, t + 0.62, 0.12, 230, 85, 0.3);
}

// ---------- the scene ----------
let state = null;

export function start() {
  if (state) { state.resume(); return; }
  state = build();
}

function build() {
  const root = document.getElementById('sushi-bar');
  const canvas = root.querySelector('canvas');
  const linksEl = root.querySelector('.bar__links');
  const data = JSON.parse(document.getElementById('bar-data').textContent);
  const pubs = data.pubs || [];
  loadClips(data.sounds);
  const images = data.images || [];

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#171010');
  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.1, 200);
  scene.add(camera);
  const LOOK = new THREE.Vector3(0, 2.55, 0);

  // ----- room -----
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 8), basic(pixTex(wallCanvas())));
  wall.position.set(0, 4, -2.2);
  scene.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), basic(pixTex(floorCanvas(), [26, 13])));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 7.8);
  scene.add(floor);

  // ----- chef -----
  const chefTex = pixTex(fromMap(CHEF, CHEF_PAL));
  const chefBlinkTex = pixTex(fromMap(CHEF_BLINK, CHEF_PAL));
  const chef = spritePlane(chefTex, 24, CHEF.length, CHEF.length / 15); // same pixel size as before
  chef.position.set(0, 0.42, -1.05);
  scene.add(chef);

  // ----- counter & belt -----
  const woodTex = pixTex(woodCanvas(64, 32, '#6b3f24', '#4e2c18', '#82512f', 8, 3), [8, 1]);
  const topTex = pixTex(woodCanvas(64, 16, '#a8794c', '#8a5f38', '#c0915e', 16, 5), [6, 1]);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.0, 1.5),
    [basic(woodTex), basic(woodTex), basic(topTex), basic(woodTex), basic(woodTex), basic(woodTex)]);
  counter.position.set(0, 0.5, 0.15);
  scene.add(counter);
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.08, 0.32), basic(topTex));
  ledge.position.set(0, 1.04, 0.86);
  scene.add(ledge);

  const BELT_L = 8.0, SLAT = 0.4;
  const beltTex = pixTex(beltCanvas(), [BELT_L / SLAT, 1]);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(BELT_L, 0.06, 0.62),
    [basic(null, '#4a4f55'), basic(null, '#4a4f55'), basic(beltTex), basic(null, '#4a4f55'), basic(null, '#6c7177'), basic(null, '#6c7177')]);
  belt.position.set(0, 1.03, 0.25);
  scene.add(belt);
  for (const z of [-0.08, 0.58]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(BELT_L, 0.07, 0.04), basic(null, '#b9bfc5'));
    rail.position.set(0, 1.08, z);
    scene.add(rail);
  }
  // hatches the belt disappears into at each end
  const hatchTex = pixTex(woodCanvas(16, 16, '#5a3320', '#3e2214', '#74462b', 16, 9));
  for (const sx of [-1, 1]) {
    const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.9), basic(hatchTex));
    hatch.position.set(sx * 3.75, 1.47, 0.25);
    scene.add(hatch);
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), basic(null, '#27406b'));
    curtain.position.set(sx * 3.75, 1.66, 0.705);
    scene.add(curtain);
  }

  // ----- science panels on the back wall, either side of the chef -----
  const panelFrame = basic(pixTex(woodCanvas(16, 16, '#3b2418', '#2a1810', '#4d3020', 16, 41)));
  function wallPanel(canvas, x, w, h, y = 3.0) {
    const tex = pixTex(canvas);
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.06), panelFrame);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
    screen.position.z = 0.035;
    g.add(frame, screen);
    g.position.set(x, y, -2.12); // default height clears the speech bubble
    scene.add(g);
    return tex;
  }
  const qftCv = makeCanvas(32, 14);
  const qftTex = wallPanel(qftCanvas(qftCv, 0), -2.3, 1.92, 0.84);
  let qftX0 = 0;
  const gaussCv = makeCanvas(GAUSS_W, GAUSS_H);
  const gaussTex = wallPanel(gaussCanvas(gaussCv, [[8, 8], [20, 14], [26, 6]], 6), 2.3, 1.6, 1.2);
  // behind Surya, between his head and the TVs: RPC overlap matrix, re-sampled every 12 s
  const rpcCv = makeCanvas(RPC_N, RPC_N);
  const rpcTex = wallPanel(overlapCanvas(rpcCv, sampleRPC()), 0, 0.78, 0.78, 3.48 - 0.78 / RPC_N);
  let rpcT0 = now();
  const GAUSS_CYCLE = 8, GAUSS_HOLD = 1.5; // seconds shrinking, then held sharp before new centres
  let gaussCenters = null, gaussT0 = -1, gaussFrame = 0;
  const randCenter = () => [2 + Math.random() * (GAUSS_W - 4), 2 + Math.random() * (GAUSS_H - 4)];
  function animatePanels(t) {
    const x0 = Math.floor(t / 3) % QFT_N; // step x0 every 3 s so the output phases rotate
    if (x0 !== qftX0) { qftX0 = x0; qftCanvas(qftCv, x0); qftTex.needsUpdate = true; }
    if (t - rpcT0 > 12) { rpcT0 = t; overlapCanvas(rpcCv, sampleRPC()); rpcTex.needsUpdate = true; }
    if (!gaussCenters || t - gaussT0 > GAUSS_CYCLE + GAUSS_HOLD) {
      gaussCenters = [randCenter(), randCenter(), randCenter()];
      gaussT0 = t;
    }
    if (++gaussFrame % 2) return;
    const k = Math.min(1, (t - gaussT0) / GAUSS_CYCLE);
    const sigma = 9 * Math.pow(1 / 9, k); // shrinks geometrically from 9 px to 1 px
    gaussCanvas(gaussCv, gaussCenters, sigma);
    gaussTex.needsUpdate = true;
  }

  // ----- stools -----
  const stoolTex = pixTex(stoolCanvas());
  for (let i = 0; i < 5; i++) {
    const s = spritePlane(stoolTex, 14, 18, 0.78);
    s.position.set(-3 + i * 1.5, 0, 1.55);
    scene.add(s);
  }

  // ----- customers: Henry and Mason chatting on the left, Andrea Montanari on the right -----
  const SEAT_H = 31 / 15; // same pixel size as the chef
  // Built-in pixel art, replaced by static/sprites/<name>.png (and <name>-talk.png) when present.
  // PNGs are drawn as seen in the scene (no flipping), 15 px per unit, anchored at bottom-centre.
  const spriteLoader = new THREE.TextureLoader();
  const spriteFiles = data.sprites || {};
  function nearest(tex) {
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function customer(name, head, pal, faceLeft, phone) {
    let rows = seatedRows(head, phone);
    if (faceLeft) rows = flipRows(rows);
    const talk = rows.map((r) => r.replace('m', 'k')); // mouth open
    const mesh = spritePlane(pixTex(fromMap(rows, pal)), 16, rows.length, SEAT_H);
    mesh.userData = { closed: mesh.material.map, open: pixTex(fromMap(talk, pal)) };
    if (spriteFiles[name]) {
      spriteLoader.load(spriteFiles[name], (tex) => {
        nearest(tex);
        const w = tex.image.width / 15, h = tex.image.height / 15;
        const geo = new THREE.PlaneGeometry(w, h);
        geo.translate(0, h / 2, 0);
        mesh.geometry.dispose();
        mesh.geometry = geo;
        mesh.userData.closed = tex;
        if (!spriteFiles[name + '-talk']) mesh.userData.open = tex;
        mesh.material.map = tex;
      });
    }
    if (spriteFiles[name + '-talk']) spriteLoader.load(spriteFiles[name + '-talk'], (tex) => { mesh.userData.open = nearest(tex); });
    return mesh;
  }
  const hipShift = 0.13; // so the hips, not the sprite centre, sit over the stool
  const henry = customer('henry', HEAD_HENRY, PAL_HENRY, false);
  henry.position.set(-3 + hipShift, 0, 1.62);
  const mason = customer('mason', HEAD_MASON, PAL_MASON, true);
  mason.position.set(-1.5 - hipShift, 0, 1.62);
  const andrea = customer('andrea', HEAD_ANDREA, PAL_ANDREA, true, true);
  andrea.position.set(3 - hipShift, 0, 1.62);
  scene.add(henry, mason, andrea);
  const bubbleTex = [1, 2, 3].map((n) => pixTex(bubbleCanvas(n)));
  const bubble = spritePlane(bubbleTex[0], 13, 9, 9 / 15);
  scene.add(bubble);
  const talkers = [
    { mesh: henry, bubbleAt: new THREE.Vector3(-3 + hipShift + 0.45, 2.05, 1.63) },
    { mesh: mason, bubbleAt: new THREE.Vector3(-1.5 - hipShift + 0.05, 2.05, 1.63) },
  ];
  let speaker = 0, nextTurn = now() + 2.5;
  function animateChat(t) {
    if (t > nextTurn) { speaker = 1 - speaker; nextTurn = t + 2 + Math.random() * 2.5; }
    talkers.forEach((p, i) => {
      const speaking = i === speaker;
      const open = speaking && Math.floor(t * 7) % 2 === 0;
      p.mesh.material.map = open ? p.mesh.userData.open : p.mesh.userData.closed;
    });
    bubble.position.copy(talkers[speaker].bubbleAt);
    bubble.material.map = bubbleTex[Math.floor(t * 2.5) % 3];
  }

  // ----- belt items: alternating sushi and coffee -----
  const SPACING = 0.8, N_ITEMS = 10; // even, so the alternation is seamless across the wrap
  const LOOP = SPACING * N_ITEMS;
  const sushiKinds = ['salmon', 'tuna', 'maki', 'tamago'];
  const sushiMats = Object.fromEntries(sushiKinds.map((k) => [k,
    new THREE.MeshBasicMaterial({ map: pixTex(sushiCanvas(k)), transparent: true, alphaTest: 0.5 })]));
  const eatenMats = Object.fromEntries(sushiKinds.map((k) => [k,
    new THREE.MeshBasicMaterial({ map: pixTex(sushiCanvas(k, true)), transparent: true, alphaTest: 0.5 })]));
  const coffeeTex = [pixTex(coffeeCanvas(0)), pixTex(coffeeCanvas(1))];
  const coffeeMat = new THREE.MeshBasicMaterial({ map: coffeeTex[0], transparent: true, alphaTest: 0.5 });
  const emptyCupMat = new THREE.MeshBasicMaterial({ map: pixTex(coffeeCanvas(0, true)), transparent: true, alphaTest: 0.5 });
  const sushiGeo = new THREE.PlaneGeometry(0.62, 0.62 * 15 / 16); sushiGeo.translate(0, 0.62 * 15 / 32, 0);
  const coffeeGeo = new THREE.PlaneGeometry(0.56, 0.56 * 19 / 16); coffeeGeo.translate(0, 0.56 * 19 / 32, 0);
  const items = [];
  const ir = rng(11);
  function fillItem(m) { // fresh sushi / full cup; happens out of sight in the kitchen hatch
    const u = m.userData;
    u.eaten = false; u.anim = null;
    m.rotation.z = 0; m.scale.setScalar(1);
    if (u.kind === 'sushi') { u.type = sushiKinds[ir() * sushiKinds.length | 0]; m.material = sushiMats[u.type]; }
    else m.material = coffeeMat;
  }
  for (let i = 0; i < N_ITEMS; i++) {
    const m = new THREE.Mesh(i % 2 === 0 ? sushiGeo : coffeeGeo, coffeeMat);
    m.userData = { kind: i % 2 === 0 ? 'sushi' : 'coffee' };
    fillItem(m);
    m.position.set(0, 1.06, 0.25);
    scene.add(m);
    items.push(m);
  }
  const ITEM_VISIBLE_X = 3.3; // beyond this the item is inside a hatch
  function consume(m) {
    const u = m.userData;
    if (u.eaten || u.anim) return;
    // The animation lasts exactly as long as the sound; the cup empties / the sushi vanishes near its end.
    let dur = playClip(u.kind === 'coffee' ? 'sip' : 'eat');
    if (!dur) { if (u.kind === 'coffee') playSip(); else playChomp(); dur = 0.62; }
    u.anim = { t0: now(), dur, swapAt: dur * 0.85 };
  }
  function animateItems(t) {
    for (const m of items) {
      const u = m.userData, an = u.anim;
      if (!an) continue;
      const el = t - an.t0, k = el / an.dur;
      if (u.kind === 'coffee') m.rotation.z = -Math.sin(Math.PI * Math.min(1, k)) * 0.35; // tip the cup
      else m.scale.set(1, 1 - 0.12 * Math.abs(Math.sin(el * Math.PI / 0.2)), 1); // a bite every 0.2 s
      if (!u.eaten && el >= an.swapAt) {
        u.eaten = true;
        m.material = u.kind === 'coffee' ? emptyCupMat : eatenMats[u.type];
      }
      if (k >= 1) { u.anim = null; m.rotation.z = 0; m.scale.setScalar(1); }
    }
  }
  let beltOffset = 0, beltFrom = 0, beltTo = 0, beltT0 = -1;
  const BELT_STEP_DUR = 1.6;
  const stepGap = () => 8 + Math.random() * 4; // the belt advances one slot about every 10 s
  let nextStep = now() + stepGap();
  function placeItems() {
    for (let i = 0; i < N_ITEMS; i++) {
      let x = (i * SPACING + beltOffset) % LOOP;
      if (x < 0) x += LOOP;
      x -= LOOP / 2;
      const m = items[i];
      if (m.userData.lastX !== undefined && x < m.userData.lastX - LOOP / 2) fillItem(m); // came back round through the kitchen
      m.userData.lastX = x;
      m.position.x = x;
    }
    beltTex.offset.x = -beltOffset / SLAT;
  }
  placeItems();

  // ----- TVs: hang from a ceiling track and travel with the belt -----
  // Each TV picks a random image while hidden inside a bulkhead and takes that
  // image's aspect ratio, so it is already the right shape when it slides into view.
  const tvs = [];
  const tvFrameTex = pixTex((() => {
    const c = makeCanvas(24, 19), ctx = c.getContext('2d');
    px(ctx, 0, 0, 24, 19, K); px(ctx, 1, 1, 22, 17, '#3d3a38'); px(ctx, 1, 1, 22, 1, '#5a5652');
    px(ctx, 2, 17, 3, 1, '#d0402b');
    return c;
  })());
  const TV_W = 1.3, TV_H = 1.03, SCR_W = 1.08, SCR_H = 0.81;
  const TV_TOP = 4.7, TV_Z = -0.35, ROD_L = 0.85; // rods run from each TV's top up to the track
  const TV_SP = SPACING * 3, N_TV = 8, TV_LOOP = TV_SP * N_TV; // wraps far off-screen, inside the bulkheads
  const SCR_AREA = SCR_W * SCR_H, BZ_X = TV_W - SCR_W, BZ_Y = TV_H - SCR_H;
  const BULK_X = 4.6; // inner faces of the bulkheads

  function screenFor(aspect) { // same screen area for every image, capped so neighbours never touch
    const sw = Math.sqrt(SCR_AREA * aspect), sh = Math.sqrt(SCR_AREA / aspect);
    const k = Math.min(1, 1.9 / sw, 1.3 / sh);
    return { sw: sw * k, sh: sh * k };
  }
  function setScreen(u, sw, sh) {
    u.sw = sw; u.sh = sh;
    u.body.scale.set((sw + BZ_X) / TV_W, (sh + BZ_Y) / TV_H, 1);
    u.screen.scale.set(sw / SCR_W, sh / SCR_H, 1);
    u.w = sw + BZ_X; u.h = sh + BZ_Y;
    u.rods.forEach((r, k) => r.position.set((k ? 1 : -1) * Math.min(0.35, u.w / 2 - 0.12), u.h / 2 + ROD_L / 2, 0));
  }
  function morphTo(u, target, dur) {
    u.morph = { from: { sw: u.sw, sh: u.sh }, to: target, t0: now(), dur };
  }
  function updateMorph(u, t) {
    const m = u.morph;
    if (!m) return;
    const k = ease((t - m.t0) / m.dur);
    setScreen(u, lerp(m.from.sw, m.to.sw, k), lerp(m.from.sh, m.to.sh, k));
    if (t - m.t0 >= m.dur) u.morph = null;
  }
  function setIdleCells(u) { // chunky static while hanging
    u.uniforms.uRes.value.set(Math.round(Math.sqrt(1200 * u.aspect)), Math.round(Math.sqrt(1200 / u.aspect)));
  }
  function setNative(u, w, h) { u.uniforms.uRes.value.set(w, h); }

  const texLoader = new THREE.TextureLoader();
  const texCache = new Map();
  function loadTex(url, cb) {
    if (texCache.has(url)) { cb(texCache.get(url)); return; }
    texLoader.load(url, (tex) => {
      tex.colorSpace = THREE.NoColorSpace; // shader works directly on encoded pixel values
      tex.minFilter = THREE.LinearMipmapLinearFilter; // clean downsampling of large photos
      tex.generateMipmaps = true;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      texCache.set(url, tex);
      cb(tex);
    });
  }

  const imageGroups = images.map((e) => pictureGroup(typeof e === 'string' ? e : e.src));
  function setStatic(u) { // back to dim, chunky static
    u.uniforms.uHasImg.value = 0;
    u.uniforms.uA.value = 1;
    u.uniforms.uScan.value = 1;
    u.uniforms.uBright.value = 0.5;
    u.imgReady = false;
    setIdleCells(u);
  }
  function assignImage(u) {
    u.entry = null;
    u.aspect = SCR_W / SCR_H;
    u.img = -1;
    if (images.length) {
      const others = tvs.filter((g) => g.userData !== u).map((g) => {
        const k = Math.abs(g.userData.index - u.index);
        return { img: g.userData.img, d: Math.min(k, N_TV - k) };
      });
      const i = pickImageIndex(images.length, others, (k) => imageGroups[k]);
      u.img = i;
      u.entry = typeof images[i] === 'string' ? { src: images[i] } : images[i];
      if (u.entry.w && u.entry.h) u.aspect = u.entry.w / u.entry.h;
    }
    u.morph = null;
    const sc = screenFor(u.aspect);
    setScreen(u, sc.sw, sc.sh);
    setStatic(u);
    // Size not known from the build (e.g. AVIF): learn it from the file and reshape.
    if (u.entry && !(u.entry.w && u.entry.h)) {
      const entry = u.entry;
      loadTex(entry.src, (tex) => {
        if (u.entry !== entry) return;
        entry.w = tex.image.width; entry.h = tex.image.height;
        u.aspect = entry.w / entry.h;
        morphTo(u, screenFor(u.aspect), 0.4);
        if (u.uniforms.uScan.value) setIdleCells(u);
      });
    }
  }

  for (let i = 0; i < N_TV; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(TV_W, TV_H, 0.5),
      [basic(null, '#2a2725'), basic(null, '#2a2725'), basic(null, '#2a2725'), basic(null, '#2a2725'), basic(tvFrameTex), basic(null, '#2a2725')]);
    g.add(body);
    const uniforms = {
      uImg: { value: null }, uHasImg: { value: 0 }, uA: { value: 1 }, uSeed: { value: newSeed() },
      uBright: { value: 0.5 }, uScan: { value: 1 }, uRes: { value: new THREE.Vector2(40, 30) }, uUV: { value: new THREE.Vector4(0, 0, 1, 1) },
    };
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCR_W, SCR_H),
      new THREE.ShaderMaterial({ uniforms, vertexShader: TV_VERT, fragmentShader: TV_FRAG }));
    screen.position.set(0, 0.03, 0.252);
    g.add(screen);
    const rods = [];
    for (let k = 0; k < 2; k++) {
      const rod = new THREE.Mesh(new THREE.BoxGeometry(0.04, ROD_L, 0.04), basic(null, '#1d1715'));
      g.add(rod);
      rods.push(rod);
    }
    const home = { pos: new THREE.Vector3(0, TV_TOP - TV_H / 2, TV_Z), quat: new THREE.Quaternion(), scale: 1 };
    g.userData = { kind: 'tv', index: i, home, uniforms, body, screen, rods, w: TV_W, h: TV_H, cy: 0,
      sw: SCR_W, sh: SCR_H, morph: null, aspect: SCR_W / SCR_H, entry: null };
    assignImage(g.userData);
    scene.add(g);
    tvs.push(g);
  }

  // ceiling track the TVs ride on, and the bulkheads they disappear into
  const track = new THREE.Mesh(new THREE.BoxGeometry(BULK_X * 2, 0.1, 0.14), basic(null, '#1d1715'));
  track.position.set(0, TV_TOP + ROD_L, TV_Z);
  scene.add(track);
  const bulkTex = pixTex(woodCanvas(32, 16, '#3e2a1f', '#2c1d15', '#4d3527', 8, 31), [3, 1.5]);
  const bulkMat = basic(bulkTex), holeMat = basic(null, '#0e0907');
  for (const sx of [-1, 1]) {
    const BW = 5.4, BH = 2.75, BY = TV_TOP - 1.45;
    const mats = [bulkMat, bulkMat, bulkMat, bulkMat, bulkMat, bulkMat];
    mats[sx > 0 ? 1 : 0] = holeMat; // the inner face reads as an opening
    const bulk = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, 1.4), mats);
    bulk.position.set(sx * (BULK_X + BW / 2), BY + BH / 2, -0.3);
    scene.add(bulk);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(BW, 0.08, 0.06), basic(null, '#74503a'));
    trim.position.set(sx * (BULK_X + BW / 2), BY + 0.04, 0.43);
    scene.add(trim);
    const noren = new THREE.Mesh(new THREE.PlaneGeometry(BW, 0.32), basic(null, '#27406b'));
    noren.position.set(sx * (BULK_X + BW / 2), BY - 0.14, 0.41);
    scene.add(noren);
  }
  // chalk scribble on the upper-left wall
  const scribbleTex = new THREE.CanvasTexture(scribbleCanvas());
  scribbleTex.colorSpace = THREE.SRGBColorSpace;
  const scribble = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75),
    new THREE.MeshBasicMaterial({ map: scribbleTex, transparent: true, depthWrite: false }));
  scribble.position.set(-6.9, 4.75, 0.415);
  scribble.rotation.z = 0.05;
  scene.add(scribble);
  // and the equation on the upper-right wall
  const eqTex = new THREE.CanvasTexture(equationCanvas());
  eqTex.colorSpace = THREE.SRGBColorSpace;
  eqTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const equation = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 4.0 * EQ_CANVAS[1] / EQ_CANVAS[0]),
    new THREE.MeshBasicMaterial({ map: eqTex, transparent: true, depthWrite: false }));
  equation.position.set(6.45, 4.6, 0.415);
  equation.rotation.z = 0.5; // rising to the right, corner to corner across the wall
  scene.add(equation);

  function placeTVs() {
    for (const g of tvs) {
      const u = g.userData;
      let x = (u.index * TV_SP + beltOffset) % TV_LOOP;
      if (x < 0) x += TV_LOOP;
      x -= TV_LOOP / 2;
      const held = focus && focus.obj === g;
      if (u.lastX !== undefined && x < u.lastX - TV_LOOP / 2) { // wrapped round, out of sight on the left
        if (held) u.reassign = true; else assignImage(u);
      }
      u.lastX = x;
      u.home.pos.set(x, TV_TOP - u.h / 2, TV_Z);
      if (!held) g.position.copy(u.home.pos);
    }
  }

  // ----- chalkboards on wheels -----
  const boards = [];
  const B_W = 2.0, B_H = 1.38, FRAME = 0.08, B_CY = 1.95;
  const frameTex = pixTex(woodCanvas(16, 16, '#7a4a2a', '#5a3320', '#94603a', 16, 21), [2, 2]);
  const wheelTex = pixTex(wheelCanvas());
  const half = Math.ceil(pubs.length / 2);
  pubs.forEach((pub, i) => {
    const side = i < half ? -1 : 1;
    const k = side < 0 ? i : i - half;
    const g = new THREE.Group();
    const boardTex = new THREE.CanvasTexture(boardCanvas(pub, 100 + i));
    boardTex.colorSpace = THREE.SRGBColorSpace;
    boardTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(B_W, B_H), new THREE.MeshBasicMaterial({ map: boardTex }));
    face.position.set(0, B_CY, 0.03);
    g.add(face);
    const back = new THREE.Mesh(new THREE.BoxGeometry(B_W + 2 * FRAME, B_H + 2 * FRAME, 0.05), basic(frameTex));
    back.position.set(0, B_CY, 0);
    g.add(back);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(B_W, 0.04, 0.12), basic(frameTex));
    tray.position.set(0, B_CY - B_H / 2 - FRAME, 0.07);
    g.add(tray);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, B_CY - 0.12, 0.06), basic(frameTex));
      leg.position.set(sx * (B_W / 2 - 0.12), (B_CY - 0.12) / 2 + 0.12, -0.04);
      g.add(leg);
    }
    const base = new THREE.Mesh(new THREE.BoxGeometry(B_W - 0.1, 0.06, 0.08), basic(frameTex));
    base.position.set(0, 0.24, -0.04);
    g.add(base);
    const wheels = [];
    for (const sx of [-1, 1]) {
      const wgeo = new THREE.PlaneGeometry(0.26, 0.26);
      const wh = new THREE.Mesh(wgeo, new THREE.MeshBasicMaterial({ map: wheelTex, transparent: true, alphaTest: 0.5 }));
      wh.position.set(sx * (B_W / 2 - 0.2), 0.13, 0.02);
      g.add(wh);
      wheels.push(wh);
    }
    const x = side * (5.0 + k * 1.25);
    const z = 2.4 - k * 1.45;
    const home = {
      pos: new THREE.Vector3(x, 0, z),
      quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -side * 0.45),
      scale: 1,
    };
    g.position.copy(home.pos);
    g.quaternion.copy(home.quat);
    g.userData = { kind: 'board', pub, home, wheels, w: B_W + 2 * FRAME, h: B_H + 2 * FRAME, cy: B_CY };
    scene.add(g);
    boards.push(g);
  });

  // ----- focus backdrop -----
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(200, 200),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0, depthWrite: false }));
  backdrop.position.set(0, 0, -6.5);
  backdrop.visible = false;
  camera.add(backdrop);

  // ----- layout -----
  function resize() {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the whole bar plus the chalkboards in view
    const halfW = 8.4, tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(11.5, halfW / (tanV * camera.aspect));
    camera.position.set(0, 3.4, d);
    camera.lookAt(LOOK);
    camera.updateProjectionMatrix();
    if (focus && focus.phase === 'held') applyPose(focus.obj, focusPose(focus.obj));
  }

  function focusPose(obj) {
    const D = 6;
    const u = obj.userData;
    const vh = 2 * D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const vw = vh * camera.aspect;
    const fill = u.kind === 'board' ? 0.76 : 0.72;
    const s = Math.min(fill * vh / u.h, 0.86 * vw / u.w);
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const lift = u.kind === 'board' ? 0.035 * vh : 0;
    const pos = camera.position.clone().addScaledVector(dir, D).addScaledVector(up, lift - u.cy * s);
    return { pos, quat: camera.quaternion.clone(), scale: s };
  }

  function applyPose(obj, p) {
    obj.position.copy(p.pos);
    obj.quaternion.copy(p.quat);
    obj.scale.setScalar(p.scale);
  }

  function lerpPose(a, b, k) {
    return {
      pos: a.pos.clone().lerp(b.pos, k),
      quat: a.quat.clone().slerp(b.quat, k),
      scale: lerp(a.scale, b.scale, k),
    };
  }

  // ----- focus / unfocus -----
  let focus = null; // { obj, phase: 'in' | 'held' | 'out', t0, ... }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROLL_DUR = reduced ? 0.4 : 1.3, LIFT_DUR = reduced ? 0.3 : 0.55, TV_DUR = reduced ? 0.3 : 0.7;
  function boardRollPoint(home) {
    return { pos: new THREE.Vector3(0, 0, 3.6), quat: new THREE.Quaternion(), scale: 1 };
  }

  function showImage(u) {
    u.uniforms.uHasImg.value = 0;
    u.imgReady = false;
    const entry = u.entry;
    if (!entry) return;
    if (entry.w && entry.h) setNative(u, entry.w, entry.h);
    loadTex(entry.src, (tex) => {
      if (!focus || focus.obj.userData !== u || u.entry !== entry) return;
      setNative(u, tex.image.width, tex.image.height);
      u.uniforms.uUV.value.set(0, 0, 1, 1); // screen already matches the image, so no crop
      u.uniforms.uImg.value = tex;
      u.uniforms.uHasImg.value = 1;
      u.imgReady = true;
    });
  }

  function focusOn(obj) {
    if (focus) return;
    const u = obj.userData;
    focus = { obj, phase: 'in', t0: now() };
    backdrop.visible = true;
    if (u.kind === 'tv') {
      u.uniforms.uSeed.value = newSeed(); // one fixed noise sample for this pull
      u.uniforms.uScan.value = 0;
      u.uniforms.uBright.value = 1;
      u.uniforms.uA.value = 1;
      u.diffT0 = -1;
      u.rods.forEach((r) => (r.visible = false));
      showImage(u);
    }
    setHover(null);
  }

  function unfocus() {
    if (!focus || focus.phase !== 'held') return;
    focus.phase = 'out';
    focus.t0 = now();
    focus.from = { pos: focus.obj.position.clone(), quat: focus.obj.quaternion.clone(), scale: focus.obj.scale.x };
    linksEl.hidden = true;
    linksEl.replaceChildren();
  }

  function showLinks(pub) {
    linksEl.replaceChildren();
    const add = (href, label) => {
      if (!href) return;
      const a = document.createElement('a');
      a.href = href; a.textContent = label; a.target = '_blank'; a.rel = 'noopener';
      linksEl.append(a);
    };
    add(pub.url, pub.url_label || 'Link');
    add(pub.arxiv, pub.arxiv_label || 'arXiv');
    const close = document.createElement('button');
    close.type = 'button'; close.className = 'bar__close'; close.setAttribute('aria-label', 'Close'); close.textContent = '×';
    close.addEventListener('click', unfocus);
    linksEl.append(close);
    linksEl.hidden = false;
  }

  function spinWheels(obj, dist) {
    for (const w of obj.userData.wheels) w.rotation.z -= dist / 0.13;
  }

  function updateFocus(t) {
    if (!focus) return;
    const obj = focus.obj, u = obj.userData;
    const el = t - focus.t0;
    if (u.kind === 'board') {
      const roll = boardRollPoint(u.home);
      if (focus.phase === 'in') {
        if (el < ROLL_DUR) {
          const k = ease(el / ROLL_DUR);
          const prev = obj.position.clone();
          applyPose(obj, lerpPose(u.home, roll, k));
          obj.rotation.z = Math.sin(el * 14) * 0.025 * (1 - k);
          spinWheels(obj, prev.distanceTo(obj.position) * Math.sign(u.home.pos.x));
          backdrop.material.opacity = 0.25 * k;
        } else if (el < ROLL_DUR + LIFT_DUR) {
          const k = ease((el - ROLL_DUR) / LIFT_DUR);
          applyPose(obj, lerpPose(roll, focusPose(obj), k));
          backdrop.material.opacity = 0.25 + 0.45 * k;
        } else {
          applyPose(obj, focusPose(obj));
          backdrop.material.opacity = 0.7;
          focus.phase = 'held';
          showLinks(u.pub);
        }
      } else if (focus.phase === 'out') {
        if (el < LIFT_DUR) {
          const k = ease(el / LIFT_DUR);
          applyPose(obj, lerpPose(focus.from, roll, k));
          backdrop.material.opacity = 0.7 - 0.45 * k;
        } else if (el < LIFT_DUR + ROLL_DUR) {
          const k = ease((el - LIFT_DUR) / ROLL_DUR);
          const prev = obj.position.clone();
          applyPose(obj, lerpPose(roll, u.home, k));
          obj.rotation.z = Math.sin(el * 14) * 0.025 * k;
          spinWheels(obj, -prev.distanceTo(obj.position) * Math.sign(u.home.pos.x));
          backdrop.material.opacity = 0.25 * (1 - k);
        } else {
          applyPose(obj, u.home);
          backdrop.visible = false;
          focus = null;
        }
      }
    } else { // tv
      if (focus.phase === 'in') {
        const k = ease(el / TV_DUR);
        applyPose(obj, lerpPose(u.home, focusPose(obj), k));
        backdrop.material.opacity = 0.7 * k;
        if (el >= TV_DUR) { focus.phase = 'held'; }
      }
      if (focus && focus.phase === 'held') {
        applyPose(obj, focusPose(obj)); // stays centred while the screen reshapes
        // the 2-second denoise starts once the TV has arrived, the image is loaded and the screen has its shape
        if (u.diffT0 < 0 && u.imgReady && !u.morph) u.diffT0 = t;
        u.uniforms.uA.value = u.diffT0 < 0 ? 1 : aSched(t - u.diffT0);
      }
      if (focus && focus.phase === 'out') {
        const k = ease(el / TV_DUR);
        applyPose(obj, lerpPose(focus.from, u.home, k));
        backdrop.material.opacity = 0.7 * (1 - k);
        if (el >= TV_DUR) {
          applyPose(obj, u.home);
          u.rods.forEach((r) => (r.visible = true));
          if (u.imgReady) {
            // the revealed image stays on the TV until it leaves the scene
            u.uniforms.uA.value = 0;
            u.uniforms.uBright.value = 0.9;
          } else {
            setStatic(u);
          }
          if (u.reassign) { u.reassign = false; assignImage(u); }
          backdrop.visible = false;
          focus = null;
        }
      }
    }
  }

  // ----- picking -----
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pickables = [...tvs, ...boards, ...items];
  let hover = null;

  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !pickables.includes(o)) o = o.parent;
      if (o && (o.userData.kind === 'sushi' || o.userData.kind === 'coffee')) {
        // only full items out on the visible part of the belt
        if (o.userData.eaten || o.userData.anim || Math.abs(o.position.x) > ITEM_VISIBLE_X) continue;
      }
      if (o) return o;
    }
    return null;
  }

  function setHover(o) {
    if (hover === o) return;
    if (hover && !focus) hover.scale.setScalar(1);
    hover = o;
    if (hover) hover.scale.setScalar(1.04);
    canvas.style.cursor = hover || (focus && focus.phase === 'held') ? 'pointer' : '';
  }

  canvas.addEventListener('pointermove', (ev) => {
    if (focus) { canvas.style.cursor = focus.phase === 'held' ? 'pointer' : ''; return; }
    setHover(pick(ev));
  });
  canvas.addEventListener('pointerleave', () => { if (!focus) setHover(null); });
  let downAt = null;
  canvas.addEventListener('pointerdown', (ev) => { downAt = [ev.clientX, ev.clientY]; });
  canvas.addEventListener('pointerup', (ev) => {
    if (!downAt || Math.hypot(ev.clientX - downAt[0], ev.clientY - downAt[1]) > 6) return;
    downAt = null;
    if (focus) { unfocus(); return; }
    const o = pick(ev);
    if (!o) return;
    o.scale.setScalar(1); hover = null;
    if (o.userData.kind === 'sushi' || o.userData.kind === 'coffee') { consume(o); canvas.style.cursor = ''; }
    else focusOn(o);
  });
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') unfocus(); });

  // ----- loop -----
  let running = false, raf = 0, frame = 0;
  let blinkUntil = 0, nextBlink = now() + 3;

  function tick() {
    raf = requestAnimationFrame(tick);
    const t = now();
    frame++;

    // conveyor: one slot forward roughly every 30 s
    if (beltT0 < 0 && t >= nextStep) { beltT0 = t; beltFrom = beltOffset; beltTo = beltOffset + SPACING; }
    if (beltT0 >= 0) {
      const k = (t - beltT0) / BELT_STEP_DUR;
      beltOffset = lerp(beltFrom, beltTo, ease(k));
      if (k >= 1) {
        beltOffset = beltTo; // keeps growing; every loop takes it modulo its own length
        beltT0 = -1;
        nextStep = t + stepGap();
      }
      placeItems();
    }

    // coffee steam + chef blink + idle TV static
    if (frame % 20 === 0) coffeeMat.map = coffeeTex[(frame / 20) % 2];
    if (t > nextBlink) { blinkUntil = t + 0.14; nextBlink = t + 2.5 + Math.random() * 3; }
    chef.material.map = t < blinkUntil ? chefBlinkTex : chefTex;
    chef.position.y = 0.42 + (Math.floor(t * 1.2) % 2) * 0.03;
    animateChat(t);
    animatePanels(t);
    if (frame % 3 === 0) {
      for (const tv of tvs) if (!focus || focus.obj !== tv) tv.userData.uniforms.uSeed.value = newSeed();
    }

    for (const tv of tvs) updateMorph(tv.userData, t);
    animateItems(t);
    placeTVs();
    updateFocus(t);
    renderer.render(scene, camera);
  }

  function resume() {
    if (running) return;
    running = true;
    resize();
    if (now() > nextStep) nextStep = now() + 2;
    raf = requestAnimationFrame(tick);
  }
  function pause() {
    running = false;
    cancelAnimationFrame(raf);
  }

  window.addEventListener('resize', () => { if (running) resize(); });
  document.addEventListener('viewchange', () => {
    if (document.documentElement.classList.contains('desktop')) resume(); else pause();
  });

  // Re-draw the boards once the chalk font has loaded.
  if (document.fonts && document.fonts.load) {
    document.fonts.load(`40px ${CHALK_FONT}`).then(() => {
      boards.forEach((b, i) => {
        const face = b.children[0];
        face.material.map.image = boardCanvas(b.userData.pub, 100 + i);
        face.material.map.needsUpdate = true;
      });
      scribbleTex.image = scribbleCanvas();
      scribbleTex.needsUpdate = true;
      eqTex.image = equationCanvas();
      eqTex.needsUpdate = true;
    }).catch(() => {});
  }

  resume();
  root.classList.add('is-ready');
  return { resume, pause };
}
