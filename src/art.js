// 모든 그래픽은 코드로 그림 (이미지 파일 없음)
export const T = 32;

export const ANIMALS = {
  squirrel: { name: '다람쥐', body: '#c47a3c', belly: '#f3d9b6', ear: 'tuft', tail: 'bushy' },
  goat: { name: '산양', body: '#e9e1d4', belly: '#fffaf2', ear: 'horn', tail: 'short' },
  deer: { name: '고라니', body: '#b08452', belly: '#ead2ac', ear: 'long', tail: 'short' },
  bear: { name: '반달곰', body: '#3d3430', belly: '#f2efe8', ear: 'round', tail: 'short', moon: true },
  rabbit: { name: '산토끼', body: '#d8cbbb', belly: '#fff', ear: 'bunny', tail: 'puff' },
  fox: { name: '여우', body: '#e07a3a', belly: '#fff4e6', ear: 'pointy', tail: 'bushy' },
};

const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const circ = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const ell = (c, x, y, rx, ry) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); };

// x,y = 발 위치 중심. dir: 0하 1좌 2우 3상
export function drawAnimal(c, kind, x, y, dir = 0, t = 0, moving = false, pose = null, packColor = '#5E8C61') {
  const a = ANIMALS[kind] || ANIMALS.squirrel;
  const bob = moving ? Math.abs(Math.sin(t * 12)) * 2 : 0;
  let dy = -bob, sway = 0;
  if (pose === 'dance') { sway = Math.sin(t * 10) * 3; dy -= Math.abs(Math.sin(t * 10)) * 4; }
  if (pose === 'sit') dy += 4;
  c.save(); c.translate(x + sway, y);
  c.fillStyle = '#0002'; ell(c, 0, 0, 10, 4);
  c.translate(0, dy);
  const side = dir === 1 ? -1 : dir === 2 ? 1 : 0;
  // 꼬리
  c.fillStyle = a.body;
  if (dir !== 0) {
    if (a.tail === 'bushy') { ell(c, -side * 9 || 0, -16, 6, 10); if (a === ANIMALS.fox) { c.fillStyle = '#fff'; circ(c, -side * 9 || 0, -24, 3.5); } }
    if (a.tail === 'puff') { c.fillStyle = '#fff'; circ(c, -side * 8 || 0, -10, 4); }
  }
  // 배낭 (뒤/옆)
  if (dir === 3 || side) { c.fillStyle = packColor; rr(c, -side * 4 - 7, -22, 14, 14, 4); }
  // 몸
  c.fillStyle = a.body; rr(c, -8, -20, 16, 16, 7);
  if (dir !== 3) { c.fillStyle = a.belly; ell(c, side * 2, -11, 5, 6); }
  // 발
  c.fillStyle = a.body; const step = moving ? Math.sin(t * 12) * 2 : 0;
  ell(c, -4, -3 + step, 3, 2.5); ell(c, 4, -3 - step, 3, 2.5);
  // 배낭 끈 (앞)
  if (dir === 0) { c.fillStyle = packColor; c.fillRect(-7, -19, 2.5, 10); c.fillRect(4.5, -19, 2.5, 10); }
  // 머리
  const hx = side * 2, hy = -28;
  c.fillStyle = a.body;
  const ear = a.ear;
  if (ear === 'bunny') { ell(c, hx - 4, hy - 13, 2.6, 7); ell(c, hx + 4, hy - 13, 2.6, 7); }
  if (ear === 'long') { ell(c, hx - 8, hy - 6, 4, 2.5); ell(c, hx + 8, hy - 6, 4, 2.5); }
  if (ear === 'round') { circ(c, hx - 7, hy - 7, 4); circ(c, hx + 7, hy - 7, 4); }
  if (ear === 'pointy' || ear === 'tuft') {
    c.beginPath(); c.moveTo(hx - 9, hy - 3); c.lineTo(hx - 6, hy - 14); c.lineTo(hx - 2, hy - 6); c.fill();
    c.beginPath(); c.moveTo(hx + 9, hy - 3); c.lineTo(hx + 6, hy - 14); c.lineTo(hx + 2, hy - 6); c.fill();
  }
  circ(c, hx, hy, 10);
  if (ear === 'horn') { c.strokeStyle = '#8a7660'; c.lineWidth = 2.5; c.beginPath(); c.arc(hx - 5, hy - 10, 4, Math.PI, Math.PI * 1.9); c.stroke(); c.beginPath(); c.arc(hx + 5, hy - 10, 4, Math.PI * 1.1, Math.PI * 2); c.stroke(); }
  if (a.moon && dir !== 3) { c.fillStyle = '#f2efe8'; c.beginPath(); c.ellipse(side * 2, -18, 6, 2.5, 0, 0, Math.PI); c.fill(); }
  if (dir !== 3) {
    c.fillStyle = a.belly; ell(c, hx + side * 3, hy + 4, 5.5, 4);
    c.fillStyle = '#2a211b';
    if (side) { circ(c, hx + side * 5, hy - 1, 1.6); circ(c, hx + side * 8, hy + 3, 1.3); }
    else { circ(c, hx - 4, hy - 1, 1.6); circ(c, hx + 4, hy - 1, 1.6); circ(c, hx, hy + 3, 1.3); c.fillStyle = '#f29a8a88'; circ(c, hx - 7, hy + 3, 2); circ(c, hx + 7, hy + 3, 2); }
  }
  if (pose === 'wave') { c.fillStyle = a.body; const w = Math.sin(t * 14) * 0.5; c.save(); c.translate(9, -20); c.rotate(-1.2 + w); rr(c, -2.5, -10, 5, 11, 2.5); c.restore(); }
  c.restore();
}

export function drawLabel(c, text, x, y, color = '#3a2e25', dot = null) {
  c.font = '600 11px sans-serif'; c.textAlign = 'center';
  const w = c.measureText(text).width + (dot ? 14 : 8);
  c.fillStyle = '#fff8eedd'; rr(c, x - w / 2, y - 9, w, 15, 7);
  if (dot) { c.fillStyle = dot; circ(c, x - w / 2 + 7, y - 1.5, 3); }
  c.fillStyle = color; c.fillText(text, x + (dot ? 3 : 0), y + 2);
}

export function drawBubble(c, text, x, y) {
  c.font = '14px sans-serif'; c.textAlign = 'center';
  const lines = wrap(c, text, 150); const w = Math.max(...lines.map(l => c.measureText(l).width)) + 18, h = lines.length * 18 + 10;
  c.fillStyle = '#fff'; c.shadowColor = '#0003'; c.shadowBlur = 6; rr(c, x - w / 2, y - h, w, h, 10); c.shadowBlur = 0;
  c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 5, y); c.lineTo(x, y + 6); c.fill();
  c.fillStyle = '#3a2e25'; lines.forEach((l, i) => c.fillText(l, x, y - h + 22 + i * 18));
}
function wrap(c, text, max) { const out = []; let line = ''; for (const ch of text) { if (c.measureText(line + ch).width > max) { out.push(line); line = ch; } else line += ch; } out.push(line); return out.slice(0, 4); }

// ---------- 바닥·벽 ----------
export const FLOORS = { wood: ['#c9945f', '#b9834f'], log: ['#a8743f', '#966534'], moss: ['#8fa86b', '#7f9a5d'], stone: ['#b8b0a2', '#a59d90'], pine: ['#d8b07a', '#c9a06a'] };
export const WALLS = { cream: ['#f3e5cc', '#e6d3b1'], pine: ['#a8784a', '#946638'], forest: ['#6f8f6a', '#5d7d58'], brick: ['#b56e52', '#9f5c43'] };

export function drawFloor(c, style, x, y, w, h) {
  const [a, b] = FLOORS[style] || FLOORS.wood;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    c.fillStyle = (j % 2) ? a : b; c.fillRect((x + i) * T, (y + j) * T, T, T);
    c.fillStyle = '#0000000d'; if ((i + j * 3) % 4 === 0) c.fillRect((x + i) * T, (y + j) * T + T - 2, T, 2);
    if (style === 'moss' && (i * 7 + j * 3) % 5 === 0) { c.fillStyle = '#6d8a4f'; circ(c, (x + i) * T + 10, (y + j) * T + 12, 2); }
  }
}
export function drawWall(c, style, w, rows = 2) {
  const [a, b] = WALLS[style] || WALLS.cream;
  c.fillStyle = a; c.fillRect(0, 0, w * T, rows * T);
  c.fillStyle = b; for (let i = 0; i < w * 2; i++) c.fillRect(i * T / 2, 0, 2, rows * T);
  c.fillStyle = '#6b4a2b'; c.fillRect(0, rows * T - 6, w * T, 6);
}

// ---------- 창밖 풍경: env = {sun:-1..1 (밤..정오), code: 날씨코드, temp} ----------
export function drawWindow(c, x, y, w, h, env, t) {
  c.save();
  c.fillStyle = '#6b4a2b'; rr(c, x - 4, y - 4, w + 8, h + 8, 6);
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  const s = env.sun;
  const sky = s < -0.15 ? ['#0e1530', '#24305a'] : s < 0.1 ? ['#f08a5d', '#f7c873'] : s < 0.35 ? ['#7fb3e0', '#f5d6a8'] : ['#6aa9e6', '#cfe8f7'];
  const cloudy = [2, 3, 45, 48].includes(env.code) || env.code >= 51;
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, cloudy && s > 0 ? '#9aa7b3' : sky[0]); g.addColorStop(1, cloudy && s > 0 ? '#d3d8dc' : sky[1]);
  c.fillStyle = g; c.fillRect(x, y, w, h);
  if (s < -0.15) { c.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { const sx = x + ((i * 97) % w), sy = y + ((i * 53) % (h * 0.6)); c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + i); c.fillRect(sx, sy, 1.5, 1.5); } c.globalAlpha = 1; c.fillStyle = '#f5f0d8'; circ(c, x + w * 0.78, y + h * 0.22, 6); }
  else if (!cloudy) { c.fillStyle = s < 0.1 ? '#ffd27a' : '#fff4c2'; circ(c, x + w * 0.75, y + h * (0.55 - s * 0.4), 8); }
  // 능선 3겹
  const ridge = (col, base, amp, f, off) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + h); for (let i = 0; i <= w; i += 4) c.lineTo(x + i, y + base - Math.abs(Math.sin((i + off) * f)) * amp - Math.sin((i + off) * f * 2.7) * amp * 0.3); c.lineTo(x + w, y + h); c.fill(); };
  const night = s < -0.15;
  ridge(night ? '#2a3550' : '#8fa9b8', h * 0.62, h * 0.32, 0.03, 10);
  ridge(night ? '#1f2a3f' : '#5f8370', h * 0.78, h * 0.25, 0.045, 60);
  ridge(night ? '#162030' : '#3f5e45', h * 0.95, h * 0.18, 0.06, 130);
  if (cloudy) { c.fillStyle = '#ffffffaa'; for (let i = 0; i < 3; i++) { const cx = x + ((t * 6 + i * 70) % (w + 60)) - 30; ell(c, cx, y + 12 + i * 8, 22, 7); } }
  const rain = (env.code >= 51 && env.code <= 67) || (env.code >= 80 && env.code <= 82) || env.code >= 95;
  const snow = (env.code >= 71 && env.code <= 77) || env.code === 85 || env.code === 86;
  if (rain) { c.strokeStyle = '#dbe8f5aa'; c.lineWidth = 1; for (let i = 0; i < 26; i++) { const rx = x + ((i * 37 + t * 40) % w), ry = y + ((i * 71 + t * 220) % h); c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - 2, ry + 7); c.stroke(); } }
  if (snow) { c.fillStyle = '#fff'; for (let i = 0; i < 22; i++) { const sx = x + ((i * 41 + Math.sin(t + i) * 8) % w), sy = y + ((i * 67 + t * 25) % h); circ(c, sx, sy, 1.6); } }
  c.restore();
  c.fillStyle = '#6b4a2b'; c.fillRect(x + w / 2 - 2, y, 4, h); c.fillRect(x, y + h / 2 - 2, w, 4);
}

// ---------- 가구 ----------
// w,h 타일 / solid 충돌 / seat 앉기 / wall 벽에 거는 것 / layer 0 바닥깔개
export const FURN = {
  log_stool: { w: 1, h: 1, solid: false, seat: true, d(c) { c.fillStyle = '#8b5a2b'; ell(c, 16, 22, 10, 6); c.fillStyle = '#c4935a'; ell(c, 16, 18, 10, 6); c.strokeStyle = '#8b5a2b'; c.beginPath(); c.ellipse(16, 18, 5, 3, 0, 0, 7); c.stroke(); } },
  wood_table: { w: 2, h: 1, solid: true, d(c) { c.fillStyle = '#6b4423'; c.fillRect(8, 16, 4, 14); c.fillRect(52, 16, 4, 14); c.fillStyle = '#a8703c'; rr(c, 2, 6, 60, 16, 4); c.fillStyle = '#c48a50'; rr(c, 2, 4, 60, 12, 4); c.fillStyle = '#fff'; circ(c, 20, 9, 3); c.fillStyle = '#7a4a2a'; circ(c, 20, 9, 2); } },
  rug_red: { w: 2, h: 2, layer: 0, d(c) { c.fillStyle = '#b5483a'; rr(c, 2, 4, 60, 56, 8); c.fillStyle = '#e8c070'; for (let i = 0; i < 4; i++) c.fillRect(2, 12 + i * 12, 60, 3); for (let i = 0; i < 4; i++) c.fillRect(10 + i * 14, 4, 3, 56); } },
  bed_quilt: { w: 2, h: 2, solid: true, d(c) { c.fillStyle = '#7a4f2c'; rr(c, 2, 0, 60, 62, 6); c.fillStyle = '#fff'; rr(c, 8, 4, 48, 14, 5); c.fillStyle = '#5E8C61'; rr(c, 5, 20, 54, 38, 5); c.fillStyle = '#e8c070'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) c.fillRect(5 + i * 18, 20 + j * 19, 18, 19); } },
  stove: { w: 1, h: 1, solid: true, d(c, t) { c.fillStyle = '#333'; c.fillRect(14, -14, 5, 16); c.fillStyle = '#3b3b3b'; rr(c, 3, 2, 26, 28, 5); c.fillStyle = '#ff9a3c'; rr(c, 9, 12, 14, 10, 3); c.fillStyle = '#ffd36b'; circ(c, 16, 18 - Math.abs(Math.sin(t * 8)) * 2, 3); } },
  campfire: { w: 1, h: 1, solid: true, d(c, t) { c.fillStyle = '#777'; for (let i = 0; i < 7; i++) circ(c, 16 + Math.cos(i) * 11, 22 + Math.sin(i) * 6, 3.5); c.fillStyle = '#6b4423'; c.save(); c.translate(16, 22); c.rotate(.5); c.fillRect(-10, -2, 20, 4); c.rotate(-1); c.fillRect(-10, -2, 20, 4); c.restore(); flame(c, 16, 20, t, 1); } },
  sofa: { w: 2, h: 1, solid: true, seat: true, d(c) { c.fillStyle = '#7b5c3e'; rr(c, 2, 2, 60, 28, 8); c.fillStyle = '#d9a46b'; rr(c, 6, 10, 52, 16, 6); c.fillStyle = '#c48a50'; rr(c, 2, 4, 10, 24, 5); rr(c, 52, 4, 10, 24, 5); } },
  bookshelf: { w: 1, h: 1, solid: true, d(c) { c.fillStyle = '#6b4423'; rr(c, 2, -14, 28, 44, 3); const cs = ['#c0533a', '#3f6e8c', '#e0b04a', '#5E8C61', '#8a5a9a']; for (let r = 0; r < 3; r++) { c.fillStyle = '#4a2e17'; c.fillRect(4, -12 + r * 14 + 11, 24, 2); for (let i = 0; i < 5; i++) { c.fillStyle = cs[(i + r) % 5]; c.fillRect(5 + i * 4.5, -12 + r * 14, 3.5, 11); } } } },
  plant_fern: { w: 1, h: 1, solid: true, d(c) { c.fillStyle = '#b5683f'; rr(c, 9, 18, 14, 12, 3); c.fillStyle = '#5E8C61'; for (let i = 0; i < 7; i++) { c.save(); c.translate(16, 19); c.rotate(-1.6 + i * 0.53); ell(c, 0, -9, 3, 9); c.restore(); } } },
  plant_pine: { w: 1, h: 1, solid: true, d(c) { c.fillStyle = '#b5683f'; rr(c, 9, 22, 14, 9, 3); c.fillStyle = '#2f5a3a'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(16, -10 + i * 9); c.lineTo(5 + i * 0, 10 + i * 6); c.lineTo(27, 10 + i * 6); c.fill(); } } },
  pack_rack: { w: 1, h: 1, solid: true, d(c) { c.fillStyle = '#6b4423'; c.fillRect(14, -6, 4, 34); c.fillRect(6, 26, 20, 4); c.fillStyle = '#e07a3a'; rr(c, 7, -2, 18, 20, 5); c.fillStyle = '#c0533a'; rr(c, 10, 8, 12, 7, 2); } },
  tent: { w: 2, h: 2, solid: true, d(c) { c.fillStyle = '#e07a3a'; c.beginPath(); c.moveTo(32, 2); c.lineTo(62, 58); c.lineTo(2, 58); c.fill(); c.fillStyle = '#b85a26'; c.beginPath(); c.moveTo(32, 2); c.lineTo(42, 58); c.lineTo(22, 58); c.fill(); c.fillStyle = '#3a2e25'; c.beginPath(); c.moveTo(32, 26); c.lineTo(40, 58); c.lineTo(24, 58); c.fill(); } },
  lamp: { w: 1, h: 1, solid: true, d(c, t) { c.fillStyle = '#ffd36b33'; circ(c, 16, 10, 16 + Math.sin(t * 3)); c.fillStyle = '#3b3b3b'; rr(c, 10, 18, 12, 12, 3); c.fillStyle = '#ffd36b'; rr(c, 11, 4, 10, 14, 3); c.fillStyle = '#3b3b3b'; c.fillRect(10, 2, 12, 3); } },
  map_frame: { w: 1, h: 1, wall: true, d(c) { c.fillStyle = '#6b4423'; rr(c, 3, 4, 26, 22, 2); c.fillStyle = '#f3e7c9'; c.fillRect(6, 7, 20, 16); c.strokeStyle = '#5E8C61'; c.lineWidth = 1; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(15, 15, 3 + i * 3, 2 + i * 2, 0.3, 0, 7); c.stroke(); } c.fillStyle = '#c0533a'; circ(c, 15, 15, 1.5); } },
  photo_frame: { w: 1, h: 1, wall: true, d(c) { c.fillStyle = '#f3efe6'; rr(c, 4, 5, 24, 20, 2); c.fillStyle = '#7fb3e0'; c.fillRect(7, 8, 18, 14); c.fillStyle = '#3f5e45'; c.beginPath(); c.moveTo(7, 22); c.lineTo(14, 12); c.lineTo(19, 18); c.lineTo(22, 14); c.lineTo(25, 22); c.fill(); } },
  wish_stone: { w: 1, h: 1, solid: true, d(c) { const st = [[16, 28, 11, 5], [16, 21, 9, 4.5], [16, 15, 7, 4], [16, 9, 5, 3.5], [16, 4, 3, 2.5]]; st.forEach(([x, y, rx, ry], i) => { c.fillStyle = ['#8d8679', '#a39c8f', '#958e81', '#b0a99c', '#8d8679'][i]; ell(c, x, y, rx, ry); }); } },
  badge_frame: { w: 1, h: 1, wall: true, d(c) { c.fillStyle = '#6b4423'; rr(c, 3, 3, 26, 24, 2); c.fillStyle = '#2f4a36'; c.fillRect(6, 6, 20, 18); ['#e0b04a', '#c0533a', '#3f6e8c', '#e9e1d4'].forEach((col, i) => { c.fillStyle = col; circ(c, 11 + (i % 2) * 10, 11 + (i >> 1) * 8, 3.2); }); } },
  trophy_silver: { w: 1, h: 1, solid: true, d(c) { c.fillStyle = '#6b4423'; c.fillRect(9, 24, 14, 6); c.fillStyle = '#c9ced6'; c.fillRect(14, 16, 4, 9); c.beginPath(); c.moveTo(7, 2); c.lineTo(25, 2); c.quadraticCurveTo(25, 18, 16, 18); c.quadraticCurveTo(7, 18, 7, 2); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.fillText('50', 16, 11); } },
  trophy_gold: { w: 1, h: 1, solid: true, d(c, t) { c.fillStyle = '#ffd36b33'; circ(c, 16, 10, 15 + Math.sin(t * 3)); c.fillStyle = '#6b4423'; c.fillRect(8, 24, 16, 6); c.fillStyle = '#e8b93a'; c.fillRect(14, 16, 4, 9); c.beginPath(); c.moveTo(6, 0); c.lineTo(26, 0); c.quadraticCurveTo(26, 18, 16, 18); c.quadraticCurveTo(6, 18, 6, 0); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.fillText('100', 16, 10); } },
  summit_stone: { w: 1, h: 1, solid: true, d(c) { c.fillStyle = '#8d8679'; rr(c, 5, -2, 22, 31, 6); c.fillStyle = '#fff'; c.font = 'bold 6px sans-serif'; c.textAlign = 'center'; c.fillText('정상', 16, 10); c.fillText('70', 16, 19); } },
  // 라운지 전용
  counter: { w: 3, h: 1, solid: true, d(c) { c.fillStyle = '#7a4f2c'; rr(c, 0, 4, 96, 28, 4); c.fillStyle = '#c48a50'; rr(c, 0, 2, 96, 10, 4); c.fillStyle = '#fff'; rr(c, 10, -6, 9, 9, 2); c.fillStyle = '#5E8C61'; rr(c, 40, -10, 16, 13, 3); c.fillStyle = '#fff'; c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.fillText('매점', 48, -1); c.fillStyle = '#e8c070'; rr(c, 72, -5, 12, 8, 2); } },
  big_fire: { w: 2, h: 2, solid: true, d(c, t) { c.fillStyle = '#888'; for (let i = 0; i < 12; i++) circ(c, 32 + Math.cos(i / 1.9) * 22, 38 + Math.sin(i / 1.9) * 13, 5); c.fillStyle = '#6b4423'; c.save(); c.translate(32, 38); c.rotate(.5); c.fillRect(-16, -3, 32, 6); c.rotate(-1); c.fillRect(-16, -3, 32, 6); c.restore(); flame(c, 32, 34, t, 1.8); } },
  noticeboard: { w: 2, h: 1, wall: true, d(c) { c.fillStyle = '#7a4f2c'; rr(c, 2, 2, 60, 28, 3); c.fillStyle = '#c9a06a'; c.fillRect(5, 5, 54, 22); [['#fff6a8', 8, 8], ['#bfe3c0', 24, 10], ['#ffd0c0', 41, 7]].forEach(([col, x, y]) => { c.fillStyle = col; c.fillRect(x, y, 13, 13); }); } },
};

function flame(c, x, y, t, s) {
  for (let i = 0; i < 3; i++) {
    const f = Math.sin(t * 9 + i * 2) * 1.5;
    c.fillStyle = ['#ff6a2b', '#ffa53c', '#ffe08a'][i];
    c.beginPath(); c.moveTo(x - (8 - i * 2.5) * s, y); c.quadraticCurveTo(x - 4 * s + f, y - (14 - i * 3) * s, x + f, y - (20 - i * 5) * s); c.quadraticCurveTo(x + 4 * s + f, y - (14 - i * 3) * s, x + (8 - i * 2.5) * s, y); c.fill();
  }
  c.fillStyle = '#ffb34722'; circ(c, x, y - 8 * s, 26 * s);
}

export function drawFurn(c, id, px, py, t = 0) {
  const f = FURN[id]; if (!f) return;
  c.save(); c.translate(px, py); f.d(c, t); c.restore();
}

// 미리보기 아이콘 (상점/트레이)
export function iconCanvas(id, size = 56) {
  const cv = document.createElement('canvas'); const dpr = 2; cv.width = cv.height = size * dpr;
  const c = cv.getContext('2d'); c.scale(dpr, dpr);
  const f = FURN[id]; const pw = f.w * T, ph = f.h * T + 16; const s = Math.min(size / pw, size / ph) * 0.9;
  c.translate((size - pw * s) / 2, (size - ph * s) / 2 + 14 * s); c.scale(s, s); f.d(c, 0.3);
  return cv;
}
export function animalCanvas(kind, size = 52) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size * 2; const c = cv.getContext('2d'); c.scale(2 * size / 52, 2 * size / 52);
  drawAnimal(c, kind, 26, 46, 0, 0); return cv;
}
