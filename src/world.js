import { T, drawAnimal, drawLabel, drawBubble, drawFloor, drawWall, drawWindow, drawFurn, FURN } from './art.js';
import { env } from './env.js';
import { sb } from './supa.js';

const cv = document.getElementById('game');
const c = cv.getContext('2d');
let W = 0, H = 0, dpr = 1;
function resize() { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; }
addEventListener('resize', resize); resize();

export const world = {
  room: null, me: null, others: new Map(), t: 0, cam: { x: 0, y: 0, s: 1 }, input: { x: 0, y: 0 }, path: null,
  edit: null, // {item:'id'|null}
  onDoor: null, onTap: null, onEnterDoor: null, onPlayerTap: null, onEditChange: null,
  channel: null, lastSent: 0, hintDoor: null,
};

// ---------- 방 ----------
export function lounge(crews = []) {
  const fixed = [
    { t: 'counter', x: 1, y: 3 }, { t: 'big_fire', x: 5, y: 9 },
    { t: 'log_stool', x: 4, y: 8 }, { t: 'log_stool', x: 7, y: 8 }, { t: 'log_stool', x: 4, y: 11 }, { t: 'log_stool', x: 7, y: 11 }, { t: 'log_stool', x: 3, y: 10 }, { t: 'log_stool', x: 8, y: 10 },
    { t: 'sofa', x: 1, y: 15 }, { t: 'sofa', x: 9, y: 15 }, { t: 'wood_table', x: 1, y: 16 }, { t: 'wood_table', x: 9, y: 16 },
    { t: 'plant_pine', x: 0, y: 2 }, { t: 'plant_pine', x: 11, y: 2 }, { t: 'bookshelf', x: 11, y: 6 }, { t: 'pack_rack', x: 0, y: 7 },
    { t: 'plant_fern', x: 0, y: 12 }, { t: 'plant_fern', x: 11, y: 12 }, { t: 'lamp', x: 10, y: 3 }, { t: 'noticeboard', x: 5, y: 0 },
    { t: 'rug_red', x: 5, y: 15 },
  ];
  return { id: 'lounge', kind: 'lounge', name: '산장 라운지', w: 12, h: 20, floor: 'log', wall: 'pine', windows: [{ x: 1, w: 4 }, { x: 7, w: 4 }],
    fixed, furniture: [], doors: [{ x: 1, y: 19, w: 2, label: '🏠 내 오두막', act: 'cabin' }, { x: 5, y: 19, w: 2, label: '🥾 크루하우스', act: 'crew' }, { x: 9, y: 19, w: 2, label: '🧘 쉼터', act: 'zen' }] };
}
export function roomFromRow(row, title) {
  const kind = row.kind; const L = row.layout || {};
  const w = kind === 'crew' ? 10 : 8, h = kind === 'crew' ? 14 : 11;
  return { id: row.id, kind, name: title, row, w, h, floor: L.floor || (kind === 'crew' ? 'log' : 'wood'), wall: L.wall || 'cream', windows: [{ x: kind === 'crew' ? 3 : 2, w: 4 }],
    fixed: kind === 'crew' ? [{ t: 'noticeboard', x: 0, y: 0 }] : [], furniture: (L.furniture || []).filter(f => FURN[f.t]), doors: [{ x: Math.floor(w / 2) - 1, y: h - 1, w: 2, label: '⛰️ 라운지로', act: 'lounge' }] };
}

function allFurn(r) { return [...r.fixed, ...r.furniture]; }
export function solidGrid(r) {
  const g = Array.from({ length: r.h }, (_, y) => Array.from({ length: r.w }, () => y < 2));
  for (const f of allFurn(r)) { const d = FURN[f.t]; if (!d || !d.solid) continue; for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) if (g[f.y + j]) g[f.y + j][f.x + i] = true; }
  return g;
}

export function enterRoom(r, spawn) {
  world.room = r; r.grid = solidGrid(r); world.path = null; world.others.clear();
  const s = spawn || (r.kind === 'lounge' ? { x: 6 * T, y: 14 * T } : { x: (r.doors[0].x + 1) * T, y: (r.doors[0].y - 1) * T + 20 });
  Object.assign(world.me, { x: s.x, y: s.y, dir: 3, pose: null, chat: null });
  joinChannel(r.id);
}

// ---------- 실시간 ----------
function joinChannel(id) {
  if (world.channel) sb.removeChannel(world.channel);
  const me = world.me;
  const ch = sb.channel('hh-room-' + id, { config: { presence: { key: me.id }, broadcast: { self: false } } });
  ch.on('presence', { event: 'sync' }, () => {
    const st = ch.presenceState(); const ids = new Set();
    for (const [k, arr] of Object.entries(st)) { if (k === me.id) continue; ids.add(k); const p = arr[0]; if (!world.others.has(k)) world.others.set(k, { ...p, tx: p.x, ty: p.y, chat: null }); }
    for (const k of [...world.others.keys()]) if (!ids.has(k)) world.others.delete(k);
    world.onCount?.(world.others.size + 1);
  });
  ch.on('broadcast', { event: 'pos' }, ({ payload: p }) => { const o = world.others.get(p.id); if (o) { o.tx = p.x; o.ty = p.y; o.dir = p.dir; o.pose = p.pose; o.moving = true; o.lastMove = world.t; } });
  ch.on('broadcast', { event: 'chat' }, ({ payload: p }) => { const o = world.others.get(p.id); if (o) o.chat = { text: p.text, until: world.t + 6 }; world.onChat?.(p); });
  ch.on('broadcast', { event: 'look' }, ({ payload: p }) => { const o = world.others.get(p.id); if (o) Object.assign(o, p); });
  ch.subscribe(async (s) => { if (s === 'SUBSCRIBED') await ch.track({ id: me.id, nick: me.nick, animal: me.animal, color: me.color, x: me.x, y: me.y, dir: me.dir }); });
  world.channel = ch;
}
export function say(text) { const me = world.me; me.chat = { text, until: world.t + 6 }; world.channel?.send({ type: 'broadcast', event: 'chat', payload: { id: me.id, nick: me.nick, text } }); }
export function setPose(p) { const me = world.me; me.pose = me.pose === p ? null : p; sendPos(true); }
export function refreshLook() { const me = world.me; world.channel?.send({ type: 'broadcast', event: 'look', payload: { id: me.id, nick: me.nick, animal: me.animal, color: me.color } }); }
function sendPos(force) { const me = world.me; if (!world.channel) return; if (!force && world.t - world.lastSent < 0.12) return; world.lastSent = world.t; world.channel.send({ type: 'broadcast', event: 'pos', payload: { id: me.id, x: Math.round(me.x), y: Math.round(me.y), dir: me.dir, pose: me.pose } }); }

// ---------- 입력 ----------
function toWorld(px, py) { const { x, y, s } = world.cam; return { x: px / s + x, y: py / s + y }; }
cv.addEventListener('pointerdown', (e) => {
  const r = cv.getBoundingClientRect(); const p = toWorld(e.clientX - r.left, e.clientY - r.top); const room = world.room; if (!room) return;
  const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
  if (world.edit) return editTap(tx, ty);
  // 다른 사람
  for (const [id, o] of world.others) if (Math.abs(o.x - p.x) < 16 && p.y < o.y + 4 && p.y > o.y - 44) return world.onPlayerTap?.(id, o);
  // 가구 탭
  const f = furnAt(tx, ty, true);
  if (f && world.onTap?.(f)) return;
  if (f && FURN[f.t].seat) return walkTo(f.x, f.y, () => { const d = FURN[f.t]; world.me.x = (f.x + d.w / 2) * T; world.me.y = (f.y + 0.8) * T; world.me.pose = 'sit'; world.me.dir = 0; sendPos(true); }, true);
  walkTo(tx, ty);
});
function furnAt(tx, ty, includeFixed) {
  const list = includeFixed ? allFurn(world.room) : world.room.furniture;
  for (let i = list.length - 1; i >= 0; i--) { const f = list[i], d = FURN[f.t]; const top = d.wall ? f.y : f.y - (d.h > 1 ? 0 : 0); if (tx >= f.x && tx < f.x + d.w && ty >= top && ty < f.y + d.h) return f; }
  return null;
}
export function walkTo(tx, ty, done, toAdjacent) {
  const g = world.room.grid, me = world.me; const sx = Math.floor(me.x / T), sy = Math.floor((me.y - 4) / T);
  const goal = (x, y) => toAdjacent ? Math.abs(x - tx) + Math.abs(y - ty) <= 1 || (x === tx && y === ty) : x === tx && y === ty;
  if (!toAdjacent && (g[ty]?.[tx] ?? true)) return;
  const prev = new Map(), q = [[sx, sy]], key = (x, y) => y * 100 + x; prev.set(key(sx, sy), null); let end = null;
  while (q.length) { const [x, y] = q.shift(); if (goal(x, y)) { end = [x, y]; break; } for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (g[ny]?.[nx] !== false || prev.has(key(nx, ny))) continue; prev.set(key(nx, ny), [x, y]); q.push([nx, ny]); } }
  if (!end) return; const path = []; let n = end; while (n) { path.unshift(n); n = prev.get(key(n[0], n[1])); }
  path.shift(); world.path = { pts: path, done }; me.pose = null;
}
export const keys = {};
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; keys[e.key.toLowerCase()] = true; });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

// ---------- 꾸미기 ----------
function editTap(tx, ty) {
  const room = world.room, sel = world.edit.item; const hit = furnAt(tx, ty, false);
  if (hit && !sel) { room.furniture.splice(room.furniture.indexOf(hit), 1); world.edit.item = hit.t; world.onEditChange?.(); return refreshGrid(); }
  if (!sel) return;
  const d = FURN[sel]; if (tx < 0 || tx + d.w > room.w) return;
  if (d.wall) { if (ty > 1) ty = 0; } else { if (ty < 2 || ty + d.h > room.h - 1) return; }
  // 겹침 검사
  for (const f of room.furniture) { const e = FURN[f.t]; if (!!e.wall !== !!d.wall || (e.layer === 0) !== (d.layer === 0)) continue; if (tx < f.x + e.w && tx + d.w > f.x && ty < f.y + e.h && ty + d.h > f.y) return world.onToast?.('다른 가구와 겹쳐요'); }
  room.furniture.push({ t: sel, x: tx, y: ty, by: world.me.id }); world.edit.item = null; world.onEditChange?.(); refreshGrid();
}
function refreshGrid() { world.room.grid = solidGrid(world.room); }

// ---------- 루프 ----------
function update(dt) {
  const me = world.me, room = world.room; if (!room) return;
  let ix = world.input.x, iy = world.input.y;
  if (keys['arrowleft'] || keys['a']) ix = -1; if (keys['arrowright'] || keys['d']) ix = 1; if (keys['arrowup'] || keys['w']) iy = -1; if (keys['arrowdown'] || keys['s']) iy = 1;
  if (ix || iy) world.path = null;
  if (world.path) {
    const [px, py] = world.path.pts[0] || []; if (px === undefined) { const d = world.path.done; world.path = null; d?.(); }
    else { const gx = (px + 0.5) * T, gy = (py + 0.75) * T; const dx = gx - me.x, dy = gy - me.y, L = Math.hypot(dx, dy); if (L < 3) world.path.pts.shift(); else { ix = dx / L; iy = dy / L; } }
  }
  const sp = 110; const L = Math.hypot(ix, iy); me.moving = L > 0.1;
  if (me.moving) {
    if (me.pose === 'sit' || me.pose === 'dance') me.pose = null;
    const vx = ix / Math.max(1, L) * sp * dt, vy = iy / Math.max(1, L) * sp * dt;
    if (!blocked(me.x + vx, me.y)) me.x += vx; if (!blocked(me.x, me.y + vy)) me.y += vy;
    me.dir = Math.abs(ix) > Math.abs(iy) ? (ix < 0 ? 1 : 2) : (iy < 0 ? 3 : 0);
    sendPos();
  }
  // 문
  const tx = Math.floor(me.x / T), ty = Math.floor((me.y - 2) / T);
  const door = room.doors.find(d => ty >= d.y - 0 && tx >= d.x && tx < d.x + d.w && ty === d.y);
  if (door !== world.hintDoor) { world.hintDoor = door; world.onDoor?.(door); }
  for (const o of world.others.values()) { o.x += (o.tx - o.x) * Math.min(1, dt * 10); o.y += (o.ty - o.y) * Math.min(1, dt * 10); if (world.t - (o.lastMove || 0) > 0.25) o.moving = false; }
}
function blocked(x, y) {
  const g = world.room.grid; for (const [ox, oy] of [[-7, -6], [7, -6], [-7, 0], [7, 0]]) { const tx = Math.floor((x + ox) / T), ty = Math.floor((y + oy) / T); if (g[ty]?.[tx] !== false) return true; }
  return false;
}
function render() {
  const room = world.room; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#2b3a2e'; c.fillRect(0, 0, W, H); if (!room) return;
  const vt = Math.min(room.w, 9); const s = Math.min(W / (vt * T), 2.4); const rw = room.w * T * s, rh = room.h * T * s;
  let camY = rh <= H - 120 ? -(H - rh) / 2 / s : Math.max(-70 / s, Math.min(world.me.y - H / s / 2, room.h * T - (H - 110) / s));
  const camX = rw <= W ? -(W - rw) / 2 / s : Math.max(0, Math.min(world.me.x - W / s / 2, room.w * T - W / s));
  world.cam.y += (camY - world.cam.y) * 0.15; if (Math.abs(world.cam.y - camY) > 200) world.cam.y = camY; world.cam.x += (camX - world.cam.x) * 0.15; if (Math.abs(world.cam.x - camX) > 200) world.cam.x = camX; world.cam.s = s;
  c.setTransform(dpr * s, 0, 0, dpr * s, -world.cam.x * s * dpr, -world.cam.y * s * dpr);
  c.fillStyle = '#00000044'; c.fillRect(-6, -6, room.w * T + 12, room.h * T + 12);
  drawFloor(c, room.floor, 0, 2, room.w, room.h - 2); drawWall(c, room.wall, room.w);
  for (const wnd of room.windows) drawWindow(c, wnd.x * T + 4, 6, wnd.w * T - 8, 2 * T - 18, env, world.t);
  // 문
  for (const d of room.doors) { c.fillStyle = '#6b4a2b'; c.fillRect(d.x * T + 2, d.y * T + 6, d.w * T - 4, T - 6); c.fillStyle = '#e8c070'; c.fillRect(d.x * T + 6, d.y * T + 10, d.w * T - 12, T - 14); c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#3a2e25'; c.fillText(d.label, (d.x + d.w / 2) * T, d.y * T + 24); }
  const items = allFurn(room);
  // 깔개·벽걸이 먼저
  for (const f of items) { const d = FURN[f.t]; if (d.layer === 0 || d.wall) drawFurn(c, f.t, f.x * T, f.y * T + (d.wall ? 4 : 0), world.t); }
  const sprites = [];
  for (const f of items) { const d = FURN[f.t]; if (d.layer === 0 || d.wall) continue; sprites.push({ y: (f.y + d.h) * T - (d.seat ? 12 : 1), draw: () => drawFurn(c, f.t, f.x * T, f.y * T, world.t) }); }
  const ppl = [[world.me.id, world.me], ...world.others];
  for (const [, p] of ppl) sprites.push({ y: p.y, draw: () => drawAnimal(c, p.animal, p.x, p.y, p.dir, world.t, p.moving, p.pose, p.color) });
  sprites.sort((a, b) => a.y - b.y).forEach(s => s.draw());
  for (const [, p] of ppl) { drawLabel(c, p.nick || '손님', p.x, p.y - 46, p === world.me ? '#c0533a' : '#3a2e25', p.color); if (p.chat && p.chat.until > world.t) drawBubble(c, p.chat.text, p.x, p.y - 58); }
  if (world.edit) { c.strokeStyle = '#ffffff55'; c.lineWidth = 1; for (let y = 0; y < room.h; y++) for (let x = 0; x < room.w; x++) c.strokeRect(x * T, y * T, T, T); }
}
let last = performance.now();
function loop(now) { const dt = Math.min(0.05, (now - last) / 1000); last = now; world.t += dt; update(dt); render(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);

// 공유 카드용 스냅샷: 방 전체를 오프스크린에 그림
export function snapshot(scale = 3) {
  const room = world.room; const cw = room.w * T * scale, chh = room.h * T * scale; const oc = document.createElement('canvas'); oc.width = cw; oc.height = chh; const g = oc.getContext('2d');
  const save = { c }; g.scale(scale, scale);
  drawFloor(g, room.floor, 0, 2, room.w, room.h - 2); drawWall(g, room.wall, room.w);
  for (const wnd of room.windows) drawWindow(g, wnd.x * T + 4, 6, wnd.w * T - 8, 2 * T - 18, env, world.t);
  const items = allFurn(room); for (const f of items) { const d = FURN[f.t]; if (d.layer === 0 || d.wall) drawFurn(g, f.t, f.x * T, f.y * T + (d.wall ? 4 : 0), 1); }
  const sp = items.filter(f => !(FURN[f.t].layer === 0 || FURN[f.t].wall)).map(f => ({ y: (f.y + FURN[f.t].h) * T, d: () => drawFurn(g, f.t, f.x * T, f.y * T, 1) }));
  sp.push({ y: world.me.y, d: () => drawAnimal(g, world.me.animal, world.me.x, world.me.y, 0, 0, false, null, world.me.color) });
  sp.sort((a, b) => a.y - b.y).forEach(s => s.d()); void save;
  return oc;
}
