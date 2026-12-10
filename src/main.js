import './style.css';
import { sb, rpc, store } from './supa.js';
import { ANIMALS, animalCanvas, iconCanvas, FURN, FLOORS, WALLS } from './art.js';
import { world, lounge, roomFromRow, enterRoom, say, setPose, refreshLook, snapshot, solidGrid } from './world.js';
import { env, loadWeather, MOUNTAINS } from './env.js';
import { LAYERS, setLayer } from './sound.js';
import { initEvents, openBoard, newEvent, loadCourses } from './events.js';
import { MOUNTAINS100, MTN, TIER, THEME, MILESTONES } from './mountains.js';

const ui = document.getElementById('ui');
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const $ = (sel, el = ui) => el.querySelector(sel);
function toast(msg) { const t = h(`<div class="toast">${esc(msg)}</div>`); ui.appendChild(t); setTimeout(() => t.remove(), 2600); }
world.onToast = toast;
function sheet(title, body) {
  const d = h(`<div class="dim"><div class="sheet"><h3>${title}<button class="x">✕</button></h3></div></div>`);
  const s = $('.sheet', d); typeof body === 'string' ? s.insertAdjacentHTML('beforeend', body) : s.appendChild(body);
  const close = () => d.remove(); $('.x', d).onclick = close; d.onclick = (e) => { if (e.target === d) close(); };
  ui.appendChild(d); return { el: s, close };
}
const COLORS = ['#5E8C61', '#E08A5B', '#3f6e8c', '#c0533a', '#8a5a9a', '#e0b04a'];

// ---------- 초대 링크 ----------
const qs = new URLSearchParams(location.search);
if (qs.get('invite')) store.set('invite', qs.get('invite'));

let profile = null, myCrews = []; let guest = false;
function needAuth(msg = '저장하려면 가입이 필요해요') { if (!guest) return false; const s = sheet('🏕️ 가입하고 내 산장 만들기', `<p class="sub"><b>${esc(msg)}.</b><br>구경은 가입 없이 마음껏 할 수 있어요.<br>가입하면 오두막·도토리·명산 스탬프가 저장돼요.</p><button class="btn" id="su">이메일로 가입하기</button><button class="link" id="li">이미 계정이 있어요 · 로그인</button>`); $('#su', s.el).onclick = () => authScreen('signup'); $('#li', s.el).onclick = () => authScreen('login'); return true; }

// ---------- 인증 ----------
function authScreen(mode = 'login', msg = '') {
  if (!guest) ui.innerHTML = ''; else ui.querySelectorAll('.screen').forEach(x => x.remove());
  const inv = store.get('invite');
  const el = h(`<div class="screen" style="z-index:60"><div class="card">
    ${guest ? '<button class="link" id="bk" style="margin:0 0 8px;text-align:left;width:auto">← 구경 계속하기</button>' : ''}<h1>🏕️ 하이크하우스</h1>
    <p class="sub">산악회·등산 크루가 모이는 작은 산장.<br>오두막을 꾸미고, 모닥불 앞에서 쉬어가요.${inv ? '<br><b>🎟️ 크루 초대장을 받았어요!</b>' : ''}</p>
    <div class="seg"><button data-m="login" class="${mode === 'login' ? 'on' : ''}">로그인</button><button data-m="signup" class="${mode === 'signup' ? 'on' : ''}">회원가입</button></div>
    <input class="field" id="em" type="email" placeholder="이메일" autocomplete="email">
    <input class="field" id="pw" type="password" placeholder="비밀번호 (6자 이상)" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}">
    <div class="err" id="er">${esc(msg)}</div>
    <button class="btn" id="go">${mode === 'login' ? '산장 들어가기' : '가입하고 인증 메일 받기'}</button>
    ${mode === 'login' ? '<button class="link" id="fg">비밀번호를 잊었어요</button>' : '<p class="sub" style="margin-top:12px;font-size:13px">가입하면 인증 메일을 보내드려요. 메일 속 링크를 누르면 바로 입장할 수 있어요. 가입하면 <a href="/terms.html" target="_blank" rel="noopener">이용약관</a>과 <a href="/privacy.html" target="_blank" rel="noopener">개인정보처리방침</a>에 동의하는 것으로 봅니다. 만 14세 이상만 가입할 수 있어요.</p>'}
  </div></div>`);
  ui.appendChild(el);
  el.querySelectorAll('.seg button').forEach(b => b.onclick = () => authScreen(b.dataset.m));
  const bk = $('#bk'); if (bk) bk.onclick = () => { el.remove(); };
  const em = $('#em'), pw = $('#pw'), er = $('#er'); em.value = store.get('email', '');
  $('#go').onclick = async () => {
    er.textContent = ''; const email = em.value.trim(), password = pw.value; store.set('email', email);
    if (!email || password.length < 6) return er.textContent = '이메일과 비밀번호(6자 이상)를 입력해 주세요';
    $('#go').disabled = true;
    if (mode === 'signup') {
      const { error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
      $('#go').disabled = false;
      if (error) return er.textContent = korErr(error.message);
      return authScreen('login', '📮 인증 메일을 보냈어요! 메일함(또는 스팸함)에서 링크를 눌러주세요.');
    }
    const { error } = await sb.auth.signInWithPassword({ email, password }); $('#go').disabled = false;
    if (error) {
      er.textContent = korErr(error.message);
      if (/confirm/i.test(error.message)) { const b = h('<button class="link">인증 메일 다시 보내기</button>'); b.onclick = async () => { await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin } }); toast('인증 메일을 다시 보냈어요'); }; er.after(b); }
    }
  };
  const fg = $('#fg'); if (fg) fg.onclick = async () => { const email = em.value.trim(); if (!email) return er.textContent = '이메일을 먼저 입력해 주세요'; await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin }); er.textContent = '비밀번호 재설정 메일을 보냈어요'; };
}
function korErr(m) {
  if (/Invalid login/i.test(m)) return '이메일 또는 비밀번호가 맞지 않아요';
  if (/confirm/i.test(m)) return '아직 메일 인증 전이에요. 메일함을 확인해 주세요';
  if (/already registered/i.test(m)) return '이미 가입된 이메일이에요. 로그인해 주세요';
  if (/rate|seconds/i.test(m)) return '잠시 후 다시 시도해 주세요';
  return m;
}

// ---------- 캐릭터 만들기 ----------
function setupScreen() {
  ui.innerHTML = '';
  let animal = 'squirrel', color = COLORS[0];
  const el = h(`<div class="screen"><div class="card"><h2>내 캐릭터 만들기</h2>
    <input class="field" id="nk" maxlength="12" placeholder="닉네임 (12자까지)">
    <div class="grid3" id="an"></div>
    <div class="sub" style="margin:0">배낭 색</div><div class="colors" id="cl"></div>
    <div class="err" id="er"></div><button class="btn" id="go">산장으로 출발 🥾</button></div></div>`);
  ui.appendChild(el);
  const an = $('#an'); for (const [k, a] of Object.entries(ANIMALS)) { const b = h(`<button class="pick ${k === animal ? 'on' : ''}" data-k="${k}"></button>`); b.appendChild(animalCanvas(k)); b.append(a.name); b.onclick = () => { animal = k; an.querySelectorAll('.pick').forEach(x => x.classList.toggle('on', x === b)); }; an.appendChild(b); }
  const cl = $('#cl'); COLORS.forEach(col => { const b = h(`<button style="background:${col}" class="${col === color ? 'on' : ''}"></button>`); b.onclick = () => { color = col; cl.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; cl.appendChild(b); });
  $('#go').onclick = async () => {
    const nick = $('#nk').value.trim(); if (!nick) return $('#er').textContent = '닉네임을 정해주세요';
    try {
      profile = await rpc('hh_create_profile', { p_nickname: nick, p_animal: animal, p_invite: store.get('invite') });
      await sb.from('hh_profiles').update({ outfit: { pack: color } }).eq('id', profile.id); profile.outfit = { pack: color };
      if (store.get('invite')) toast('🎉 크루에 가입했어요! 초대 보상 도토리 +20'); store.set('invite', null);
      startGame();
    } catch (e) { $('#er').textContent = e.message; }
  };
}

// ---------- 게임 ----------
async function loadCrews() {
  const { data } = await sb.from('hh_crew_members').select('role, hh_crews(*)').eq('user_id', profile.id);
  myCrews = (data || []).map(r => ({ ...r.hh_crews, role: r.role }));
}
async function startGame() {
  ui.innerHTML = '';
  world.me = { id: profile.id, nick: profile.nickname, animal: profile.animal, color: profile.outfit?.pack || COLORS[0], x: 0, y: 0, dir: 0 };
  const inv = guest ? null : store.get('invite');
  if (inv) { try { const c = await rpc('hh_join_crew', { p_code: inv }); toast(`🥾 ${c.name} 크루에 들어왔어요`); } catch (e) { toast(e.message); } store.set('invite', null); }
  if (!guest) await loadCrews();
  if (!guest) try { const before = profile.acorns; profile.acorns = await rpc('hh_checkin'); if (profile.acorns > before) toast('☀️ 오늘 첫 방문! 도토리 +5'); } catch {}
  const m = MOUNTAINS.find(x => x.id === store.get('mountain')) || MOUNTAINS[0];
  loadWeather(m).then(updHud); setInterval(() => loadWeather(env.mountain).then(updHud), 15 * 60000);
  buildHud(); goLounge();
  history.replaceState(null, '', location.pathname);
}
function goLounge() { enterRoom(lounge()); updHud(); }
async function goCabin(ownerId = profile.id, nick = profile.nickname) {
  const { data, error } = await sb.from('hh_rooms').select('*').eq('kind', 'cabin').eq('owner_user', ownerId).maybeSingle();
  if (error || !data) return toast(ownerId === profile.id ? '오두막을 찾을 수 없어요' : '이 오두막은 지금 들어갈 수 없어요 🔒');
  const r = roomFromRow(data, `${nick}의 오두막`); r.canEdit = ownerId === profile.id; enterRoom(r); updHud();
}
async function goCrew(crew) {
  const { data } = await sb.from('hh_rooms').select('*').eq('crew_id', crew.id).maybeSingle(); if (!data) return toast('크루하우스를 찾을 수 없어요');
  const r = roomFromRow(data, `${crew.name} 크루하우스`); r.crew = crew; r.canEdit = myCrews.some(c => c.id === crew.id); r.wall = data.layout?.wall || 'pine'; enterRoom(r); updHud();
}

// ---------- HUD ----------
let hud;
function buildHud() {
  hud = h(`<div>
    <div class="hud"><span class="pill" id="place"></span><span class="pill" id="wx"></span><span class="spacer"></span><span class="pill" id="cnt">👥 1</span><span class="pill" id="acorn">🌰 0</span></div>
    <div class="side" id="side"></div>
    <div class="emotes"><button class="ib" data-p="wave">👋</button><button class="ib" data-p="dance">💃</button></div>
    <div class="joy" id="joy"><i></i></div>
    <div class="bottom"><form class="chat" id="chat"><input maxlength="80" placeholder="한마디 하기…" enterkeyhint="send"><button>전송</button></form></div>
  </div>`);
  ui.appendChild(hud);
  hud.querySelectorAll('[data-p]').forEach(b => b.onclick = () => setPose(b.dataset.p));
  $('#chat').onsubmit = (e) => { e.preventDefault(); const i = $('#chat input'); const v = i.value.trim(); if (v) say(v); i.value = ''; i.blur(); };
  $('#acorn').onclick = () => openShop();
  if (guest) { const b = h(`<button class="pill" style="background:#E08A5B;color:#fff">가입 ✨</button>`); b.onclick = () => authScreen('signup'); $('.hud').insertBefore(b, $('#cnt')); $('#acorn').style.display = 'none'; setTimeout(() => toast(store.get('invite') ? '🎟️ 초대받은 크루가 있어요! 가입하면 바로 합류해요' : '👀 구경 중이에요. 마음에 들면 가입하고 내 오두막도 만들어 보세요'), 800); }
  $('#wx').onclick = openSettings;
  joystick($('#joy'));
  world.onCount = (n) => { $('#cnt').textContent = `👥 ${n}`; };
  world.onDoor = (d) => { $('.hint')?.remove(); if (!d) return; const b = h(`<button class="hint">▶ ${esc(d.label)}</button>`); b.onclick = () => doorAct(d.act); hud.appendChild(b); };
  world.onTap = (f) => {
    if (world.room.kind === 'crew' && f.t === 'noticeboard') { openBoard(world.room.crew); return true; }
    if (world.room.kind !== 'lounge') return false;
    if (f.t === 'counter') { openCounter(); return true; }
    if (f.t === 'noticeboard') { openBoard(); return true; }
    if (f.t === 'big_fire') { openZen('fire'); return true; }
    return false;
  };
  world.onPlayerTap = (id, o) => {
    const s = sheet(`${esc(o.nick)} <span style="font-size:13px;color:#8a7a6a">${ANIMALS[o.animal]?.name || ''}</span>`, `<div style="display:flex;gap:8px"><button class="btn sm green" id="hi">👋 인사하기</button><button class="btn sm" id="vs">🏠 오두막 놀러가기</button></div>`);
    $('#hi', s.el).onclick = () => { say(`${o.nick}님 안녕하세요! 👋`); s.close(); };
    $('#vs', s.el).onclick = () => { s.close(); if (!needAuth('가입하면 다른 오두막도 구경할 수 있어요')) goCabin(id, o.nick); };
  };
}
function updHud() {
  if (!hud) return; const r = world.room;
  const g = grade(profile); world.me.nick = `${g.ico}${profile.nickname}`;
  $('#place').textContent = r ? (r.kind === 'lounge' ? '⛰️ ' : r.kind === 'crew' ? '🥾 ' : '🏠 ') + r.name : '';
  $('#wx').textContent = env.label || '🌤️';
  $('#acorn').textContent = `🌰 ${profile.acorns}`;
  const side = $('#side'); side.innerHTML = '';
  const add = (ico, label, fn) => { const b = h(`<button class="ib">${ico}<small>${label}</small></button>`); b.onclick = fn; side.appendChild(b); };
  add('🎧', '자연의 소리', openSound); add('📕', '명산100', openStamps);
  if (r?.kind !== 'lounge') { if (r.canEdit) add('🎨', '꾸미기', startEdit); add('📖', '방명록', openGuestbook); add('📸', '자랑하기', shareCard); }
  if (r?.kind === 'crew') { add('📌', '산행', () => openBoard(r.crew)); add('🎟️', '초대', () => inviteSheet(r.crew)); }
  if (r?.kind === 'lounge') { add('📌', '산행', () => openBoard()); add('🛒', '매점', () => openShop()); add('🥾', '크루', openCrews); }
  add('⚙️', '설정', openSettings);
}
function doorAct(a) { if (a !== 'lounge' && a !== 'zen' && a === 'cabin' && needAuth('가입하면 나만의 오두막이 생겨요')) return; if (a === 'cabin') goCabin(); else if (a === 'lounge') goLounge(); else if (a === 'crew') openCrews(); else if (a === 'zen') openZen('forest'); }

function joystick(el) {
  const knob = el.querySelector('i'); let id = null, cx = 0, cy = 0;
  el.addEventListener('pointerdown', e => { id = e.pointerId; el.setPointerCapture(id); const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; mv(e); });
  const mv = e => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy; const L = Math.hypot(dx, dy), m = 36; if (L > m) { dx = dx / L * m; dy = dy / L * m; } knob.style.transform = `translate(${dx}px,${dy}px)`; world.input.x = Math.abs(dx) > 6 ? dx / m : 0; world.input.y = Math.abs(dy) > 6 ? dy / m : 0; world.path = null; };
  el.addEventListener('pointermove', mv);
  const up = e => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; world.input.x = world.input.y = 0; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}

// ---------- 크루 ----------
function openCrews() {
  const s = sheet('🥾 크루하우스', '<div id="list"></div><div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm green" id="mk">＋ 크루 만들기</button><button class="btn sm ghost" id="jn">초대 코드 입력</button></div>');
  const list = $('#list', s.el);
  if (guest) list.innerHTML = '<p class="sub">크루하우스는 산악회·등산 크루가 함께 꾸미는 공간이에요. 크루장이 단톡방에 초대 링크를 공유하면 회원들이 모일 수 있어요.<br>가입 후 새 크루를 만들거나 초대 코드로 합류해 보세요.</p>';
  else if (!myCrews.length) list.innerHTML = '<p class="sub">아직 속한 크루가 없어요. 우리 산악회를 만들고 단톡방에 초대 링크를 공유해 보세요!</p>';
  myCrews.forEach(c => { const r = h(`<div class="row"><span style="width:14px;height:14px;border-radius:50%;background:${c.color}"></span><div class="t"><b>${esc(c.name)}</b><span>${c.role === 'owner' ? '크루장' : '회원'}</span></div><button class="btn sm">들어가기</button></div>`); $('button', r).onclick = () => { s.close(); goCrew(c); }; list.appendChild(r); });
  $('#mk', s.el).onclick = () => { if (needAuth('크루를 만들려면 가입이 필요해요')) return; s.close(); createCrew(); };
  $('#jn', s.el).onclick = async () => { if (needAuth('크루에 들어가려면 가입이 필요해요')) return; const code = prompt('초대 코드 8자리'); if (!code) return; try { const c = await rpc('hh_join_crew', { p_code: code.trim() }); await loadCrews(); s.close(); toast(`${c.name} 크루에 들어왔어요`); goCrew(c); } catch (e) { toast(e.message); } };
}
function createCrew() {
  let color = COLORS[0];
  const s = sheet('새 크루 만들기', `<input class="field" id="nm" maxlength="20" placeholder="크루 이름 (예: 시애라 산악회)"><div class="colors" id="cl"></div><button class="btn" id="go">만들기</button>`);
  const cl = $('#cl', s.el); COLORS.forEach(col => { const b = h(`<button style="background:${col}" class="${col === color ? 'on' : ''}"></button>`); b.onclick = () => { color = col; cl.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; cl.appendChild(b); });
  $('#go', s.el).onclick = async () => { const name = $('#nm', s.el).value.trim(); if (!name) return; try { const c = await rpc('hh_create_crew', { p_name: name, p_color: color }); await loadCrews(); s.close(); goCrew({ ...c, role: 'owner' }); setTimeout(() => inviteSheet(c), 600); } catch (e) { toast(e.message); } };
}
function inviteSheet(crew) {
  const url = `${location.origin}/?invite=${crew.invite_code}`;
  const s = sheet('🎟️ 크루 초대하기', `<p class="sub">이 링크로 가입하면 <b>초대한 사람과 가입한 사람 모두 도토리 20개</b>!<br>단톡방에 붙여넣어 보세요.</p><input class="field" readonly value="${url}"><p class="sub">초대 코드: <b>${crew.invite_code}</b></p><button class="btn" id="sh">링크 공유하기</button>`);
  $('#sh', s.el).onclick = async () => { const text = `⛰️ ${crew.name} 크루하우스에 놀러와요! 오두막도 꾸미고 산행 일정도 여기서 잡아요 🏕️`; try { if (navigator.share) await navigator.share({ title: '하이크하우스', text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('링크를 복사했어요'); } } catch {} };
}

// ---------- 꾸미기 ----------
let inventory = {}, items = [];
async function loadShop() {
  const [{ data: it }, { data: inv }] = await Promise.all([sb.from('hh_items').select('*').order('price'), guest ? { data: [] } : sb.from('hh_inventory').select('*')]);
  items = (it || []).filter(i => FURN[i.id]); inventory = Object.fromEntries((inv || []).map(r => [r.item_id, r.qty]));
}
async function startEdit() {
  await loadShop(); const room = world.room; const backup = JSON.stringify(room.furniture); const bf = room.floor, bw = room.wall;
  world.edit = { item: null }; hud.style.display = 'none';
  const bar = h(`<div class="editbar"><div class="top">🎨 꾸미기 <span style="font-weight:400;font-size:12px;color:#8a7a6a">가구를 고른 뒤 바닥을 톡 누르고, 놓인 가구는 다시 톡 눌러 옮겨요</span></div>
    <div class="tray" id="tray"></div>
    <div style="display:flex;gap:6px;margin:10px 0;overflow-x:auto" id="styles"></div>
    <div style="display:flex;gap:8px"><button class="btn ghost" id="cn">취소</button><button class="btn ghost" id="sp">🛒 상점</button><button class="btn green" id="sv">저장</button></div></div>`);
  ui.appendChild(bar);
  const placedBy = (id) => room.furniture.filter(f => f.t === id && (f.by === profile.id || !f.by)).length;
  const draw = () => {
    const tray = $('#tray', bar); tray.innerHTML = '';
    for (const it of items) {
      const free = it.price === 0 && it.category !== 'reward'; const left = free ? '∞' : (inventory[it.id] || 0) - placedBy(it.id);
      if (!free && (inventory[it.id] || 0) === 0) continue;
      const b = h(`<button class="item ${world.edit.item === it.id ? 'on' : ''}"><span class="q">${left}</span></button>`); b.prepend(iconCanvas(it.id)); b.append(it.name);
      b.onclick = () => { if (left !== '∞' && left <= 0) return toast('가지고 있는 가구를 모두 놓았어요'); world.edit.item = world.edit.item === it.id ? null : it.id; draw(); };
      tray.appendChild(b);
    }
  };
  world.onEditChange = draw; draw();
  const st = $('#styles', bar);
  Object.keys(FLOORS).forEach(k => { const b = h(`<button class="btn sm ghost" style="background:${FLOORS[k][0]};color:#fff;flex:0 0 auto">바닥</button>`); b.onclick = () => room.floor = k; st.appendChild(b); });
  Object.keys(WALLS).forEach(k => { const b = h(`<button class="btn sm ghost" style="background:${WALLS[k][0]};flex:0 0 auto">벽지</button>`); b.onclick = () => room.wall = k; st.appendChild(b); });
  const end = () => { world.edit = null; world.onEditChange = null; bar.remove(); hud.style.display = ''; room.grid = solidGrid(room); };
  $('#cn', bar).onclick = () => { room.furniture = JSON.parse(backup); room.floor = bf; room.wall = bw; end(); };
  $('#sp', bar).onclick = () => openShop(() => draw());
  $('#sv', bar).onclick = async () => {
    const layout = { floor: room.floor, wall: room.wall, furniture: room.furniture };
    const { error } = await sb.from('hh_rooms').update({ layout, updated_at: new Date().toISOString() }).eq('id', room.id);
    if (error) return toast('저장 실패: ' + error.message); toast('저장했어요 ✨'); end();
  };
}
async function openShop(after) {
  await loadShop();
  const s = sheet(`🛒 산장 매점 <span style="font-size:14px">🌰 <b id="ac">${profile.acorns}</b></span>`, `<p class="sub">도토리는 출석·알바·친구 초대로 모아요.${guest ? '<br>👀 구경 중 · 사려면 가입이 필요해요' : ''}</p><div class="items" id="its"></div>`);
  const box = $('#its', s.el);
  const draw = () => { box.innerHTML = ''; for (const it of items.filter(i => i.category !== 'reward')) { const b = h(`<button class="item">${inventory[it.id] ? `<span class="q">${inventory[it.id]}</span>` : ''}</button>`); b.prepend(iconCanvas(it.id)); b.insertAdjacentHTML('beforeend', `${esc(it.name)}<div class="p">${it.price ? '🌰 ' + it.price : '무료'}</div>`);
    b.onclick = async () => { if (needAuth(`${it.name}을(를) 사려면 가입이 필요해요`)) return; if (!it.price) return toast('무료 가구는 꾸미기 메뉴에서 바로 쓸 수 있어요'); if (!confirm(`${it.name}을(를) 도토리 ${it.price}개에 살까요?`)) return; try { profile.acorns = await rpc('hh_buy_item', { p_item: it.id }); inventory[it.id] = (inventory[it.id] || 0) + 1; $('#ac', s.el).textContent = profile.acorns; updHud(); draw(); after?.(); toast(`${it.name} 구매 완료!`); } catch (e) { toast(e.message); } };
    box.appendChild(b); } };
  draw();
}

// ---------- 매점 카운터 / 알바 ----------
function openCounter() {
  const s = sheet('☕ 산장 매점', `<div class="row"><div class="t"><b>🧑‍🍳 매점 알바하기</b><span>30초 동안 주문을 받아요 · 하루 5번 · 최대 도토리 8개</span></div><button class="btn sm" id="wk">시작</button></div>
    <div class="row"><div class="t"><b>🍜 메뉴 주문</b><span>주문하면 캐릭터 머리 위에 떠요 (무료)</span></div></div><div style="display:flex;gap:8px;flex-wrap:wrap" id="mn"></div>
    <div class="row"><div class="t"><b>🛒 가구 매점</b><span>도토리로 가구 사기</span></div><button class="btn sm ghost" id="sp">열기</button></div>`);
  ['☕ 믹스커피', '🍜 컵라면', '🍶 막걸리', '🥞 파전', '🍫 초코바', '🍠 군고구마'].forEach(m => { const b = h(`<button class="btn sm ghost">${m}</button>`); b.onclick = () => { say(`${m} 주문했어요!`); s.close(); }; $('#mn', s.el).appendChild(b); });
  $('#wk', s.el).onclick = () => { if (needAuth('매점 알바로 도토리를 벌려면 가입이 필요해요')) return; s.close(); workGame(); };
  $('#sp', s.el).onclick = () => { s.close(); openShop(); };
}
function workGame() {
  const MENU = ['☕', '🍜', '🍶', '🥞']; const GUESTS = ['🐿️', '🐐', '🦌', '🐻', '🐰', '🦊'];
  let served = 0, miss = 0, left = 30, want;
  const s = sheet('🧑‍🍳 매점 알바', `<div style="text-align:center"><div style="font-size:14px;color:#8a7a6a">남은 시간 <b id="tm">30</b>초 · 서빙 <b id="sv">0</b></div>
    <div style="font-size:64px;margin:14px 0 4px" id="gs"></div><div class="gb" style="display:inline-block;font-size:30px;min-width:90px" id="od"></div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px" id="bt"></div></div>`);
  const next = () => { want = MENU[Math.random() * 4 | 0]; $('#gs', s.el).textContent = GUESTS[Math.random() * 6 | 0]; $('#od', s.el).textContent = want; };
  MENU.forEach(m => { const b = h(`<button class="btn ghost" style="font-size:30px;padding:12px 0">${m}</button>`); b.onclick = () => { if (!left) return; if (m === want) { served++; $('#sv', s.el).textContent = served; } else { miss++; left = Math.max(0, left - 2); } next(); }; $('#bt', s.el).appendChild(b); });
  next();
  const iv = setInterval(async () => { left--; const tm = $('#tm', s.el); if (tm) tm.textContent = Math.max(0, left); if (left > 0 && document.body.contains(s.el)) return; clearInterval(iv); if (!document.body.contains(s.el)) return;
    try { const before = profile.acorns; profile.acorns = await rpc('hh_work', { p_served: served }); updHud(); s.el.innerHTML = `<h3>알바 끝! 🎉</h3><p class="sub">${served}명 서빙 · 도토리 +${profile.acorns - before}</p><button class="btn">좋아요</button>`; } catch (e) { s.el.innerHTML = `<h3>알바 끝!</h3><p class="sub">${esc(e.message)}</p><button class="btn">확인</button>`; }
    $('button', s.el).onclick = s.close; }, 1000);
}
initEvents({ h, esc, $, sheet, toast, needAuth, guest: () => guest, profile: () => profile, crews: () => myCrews, me: () => world.me, openCrews,
  onAcorn: (g) => { profile.acorns += g; profile.hikes = (profile.hikes || 0) + 1; updHud(); },
  refresh: async () => { const { data } = await sb.from('hh_profiles').select('acorns,hikes,noshows').eq('id', profile.id).single(); if (data) Object.assign(profile, data); updHud(); } });

// ---------- 방명록 ----------
async function openGuestbook() {
  const room = world.room; const s = sheet('📖 방명록', `<form id="f" style="display:flex;gap:6px;margin-bottom:12px"><input class="field" style="margin:0" maxlength="200" placeholder="따뜻한 한마디 남기기"><button class="btn sm">남기기</button></form><div id="l">불러오는 중…</div>`);
  const load = async () => { const { data } = await sb.from('hh_guestbook').select('id, body, created_at, author_id').eq('room_id', room.id).order('created_at', { ascending: false }).limit(50);
    const ids = [...new Set((data || []).map(g => g.author_id))]; const { data: ps } = ids.length ? await sb.from('hh_profiles').select('id,nickname').in('id', ids) : { data: [] }; const nm = Object.fromEntries((ps || []).map(p => [p.id, p.nickname]));
    const l = $('#l', s.el); l.innerHTML = data?.length ? '' : '<p class="sub">첫 방명록을 남겨주세요 🌱</p>';
    (data || []).forEach(g => l.appendChild(h(`<div class="gb">${esc(g.body)}<small>${esc(nm[g.author_id] || '익명')} · ${new Date(g.created_at).toLocaleDateString('ko-KR')}</small></div>`))); };
  $('#f', s.el).onsubmit = async (e) => { e.preventDefault(); const i = $('input', s.el); const body = i.value.trim(); if (!body) return; const { error } = await sb.from('hh_guestbook').insert({ room_id: room.id, author_id: profile.id, body }); if (error) return toast(error.message); i.value = ''; load(); };
  load();
}

// ---------- 공유 카드 (9:16) ----------
async function shareCard() {
  const room = world.room; const snap = snapshot(3); const cw = 1080, chh = 1920; const cv = document.createElement('canvas'); cv.width = cw; cv.height = chh; const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, chh); grd.addColorStop(0, '#cfe3d0'); grd.addColorStop(1, '#e7c9a0'); g.fillStyle = grd; g.fillRect(0, 0, cw, chh);
  const s = Math.min((cw - 120) / snap.width, (chh - 520) / snap.height); const w = snap.width * s, hh = snap.height * s; const x = (cw - w) / 2, y = 300;
  g.fillStyle = '#0003'; g.beginPath(); g.roundRect(x + 10, y + 14, w, hh, 40); g.fill(); g.save(); g.beginPath(); g.roundRect(x, y, w, hh, 40); g.clip(); g.drawImage(snap, x, y, w, hh); g.restore();
  g.fillStyle = '#3a2e25'; g.textAlign = 'center'; g.font = 'bold 72px sans-serif'; g.fillText(room.name, cw / 2, 180); g.font = '40px sans-serif'; g.fillStyle = '#5d4b3c'; g.fillText(env.label ? `오늘 창밖은 ${env.label}` : '오늘도 산장에서 쉬어가요', cw / 2, 250);
  g.font = 'bold 44px sans-serif'; g.fillStyle = '#3f5e45'; g.fillText('🏕️ 하이크하우스', cw / 2, chh - 130); g.font = '34px sans-serif'; g.fillStyle = '#5d4b3c'; g.fillText(location.host, cw / 2, chh - 80);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); const file = new File([blob], 'hikehouse.png', { type: 'image/png' });
  try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: room.name, text: `${room.name} 구경 와요 🏕️ ${location.origin}` }); } catch { return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hikehouse.png'; a.click(); toast('이미지를 저장했어요');
}

// ---------- 자연 소리 · 쉼터 ----------
function openSound() {
  const vols = store.get('vols', {}); const s = sheet('🎧 자연 소리', '<p class="sub">소리를 조합해 나만의 산속 소리를 만들어 보세요. 화면을 꺼도 들을 수 있으니 이어폰을 추천해요!</p><div id="sl"></div>');
  LAYERS.forEach(L => { const r = h(`<div class="slider"><span>${L.name}</span><input type="range" min="0" max="1" step="0.05" value="${vols[L.id] || 0}"></div>`); $('input', r).oninput = (e) => { vols[L.id] = +e.target.value; setLayer(L.id, vols[L.id]); store.set('vols', vols); }; $('#sl', s.el).appendChild(r); });
}
function openZen(kind) {
  let secs = 0, timer = 300, raf; const z = h(`<div class="zen"><canvas></canvas><div class="time" id="tm"></div><div class="bar"><button class="btn sm ghost" data-m="3">3분</button><button class="btn sm ghost" data-m="5">5분</button><button class="btn sm ghost" data-m="10">10분</button><button class="btn sm" id="ex">나가기</button></div></div>`);
  ui.appendChild(z); const cv = $('canvas', z), g = cv.getContext('2d'); const fit = () => { cv.width = cv.clientWidth * 2; cv.height = cv.clientHeight * 2; }; fit();
  const prev = store.get('vols', {}); if (kind === 'fire') { setLayer('fire', 0.9); setLayer('night', 0.4); } else { setLayer('wind', 0.6); setLayer('birds', 0.6); setLayer('stream', 0.4); }
  z.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { timer = +b.dataset.m * 60; secs = 0; });
  const parts = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), v: Math.random() }));
  let t0 = performance.now();
  const frame = (now) => { const t = (now - t0) / 1000; secs = t; const W = cv.width, H = cv.height; g.setTransform(1, 0, 0, 1, 0, 0);
    if (kind === 'fire') { g.fillStyle = '#07060a'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.68; const glow = g.createRadialGradient(cx, cy, 10, cx, cy, W * 0.7); glow.addColorStop(0, `rgba(255,140,50,${0.35 + Math.sin(t * 3) * 0.05})`); glow.addColorStop(1, 'transparent'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) { const f = Math.sin(t * (6 + i) + i * 2 + k) * 14; const sw = (180 - k * 50) * (1 - Math.abs(i - 2) * 0.22); g.fillStyle = ['#ff5a1f', '#ffa13c', '#ffe08a'][k]; g.globalAlpha = 0.85; g.beginPath(); const bx = cx + (i - 2) * 60; g.moveTo(bx - sw / 2, cy); g.quadraticCurveTo(bx - sw / 3 + f, cy - (380 - k * 90) * 0.6, bx + f * 1.5, cy - (420 - k * 100) * (0.8 + 0.2 * Math.sin(t * 4 + i))); g.quadraticCurveTo(bx + sw / 3 + f, cy - (380 - k * 90) * 0.6, bx + sw / 2, cy); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = '#4a2e17'; g.save(); g.translate(cx, cy + 20); g.rotate(0.25); g.fillRect(-260, -26, 520, 52); g.rotate(-0.5); g.fillRect(-260, -26, 520, 52); g.restore();
      parts.forEach(p => { p.y -= 0.002 + p.v * 0.004; if (p.y < 0.2) { p.y = 0.68; p.x = 0.4 + Math.random() * 0.2; } g.fillStyle = `rgba(255,${150 + p.v * 80},60,${p.y})`; g.fillRect(p.x * W + Math.sin(t * 2 + p.v * 9) * 30, p.y * H, 5, 5); });
    } else { const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#9fc6dd'); sky.addColorStop(1, '#e8efe0'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
      const layer = (col, base, amp, f, sp) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * base - Math.abs(Math.sin(x * f + t * sp)) * amp - Math.sin(x * f * 2.3) * amp * 0.3); g.lineTo(W, H); g.fill(); };
      layer('#9db4bf', 0.5, H * 0.18, 0.004, 0.01); layer('#6f9478', 0.66, H * 0.14, 0.006, 0.02); layer('#3f5e45', 0.82, H * 0.1, 0.009, 0.03);
      for (let i = 0; i < 18; i++) { const x = (i / 18) * W + Math.sin(i) * 30, y = H * 0.86 + (i % 3) * 30; g.fillStyle = '#26402d'; g.beginPath(); g.moveTo(x, y - 160 - (i % 4) * 30 + Math.sin(t + i) * 4); g.lineTo(x - 50, y + 20); g.lineTo(x + 50, y + 20); g.fill(); }
      parts.forEach(p => { p.x += 0.0004 + p.v * 0.0006; if (p.x > 1) p.x = 0; g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(p.x * W, p.y * H * 0.5 + Math.sin(t + p.v * 10) * 20, 3, 3); }); }
    const rem = Math.max(0, timer - secs); $('#tm', z).textContent = rem > 0 ? `${kind === 'fire' ? '불멍' : '숲멍'} · ${Math.floor(rem / 60)}:${String(Math.floor(rem % 60)).padStart(2, '0')}` : '잘 쉬었어요 🌿';
    raf = requestAnimationFrame(frame); };
  raf = requestAnimationFrame(frame);
  $('#ex', z).onclick = () => { cancelAnimationFrame(raf); z.remove(); LAYERS.forEach(L => setLayer(L.id, prev[L.id] || 0)); };
}

// ---------- 100대 명산 스탬프북 ----------
async function openStamps() {
  const [{ data: st }, { data: ms }] = guest ? [{ data: [] }, { data: [] }] : await Promise.all([sb.from('hh_stamps').select('mountain_id,count').eq('user_id', profile.id), sb.from('hh_milestones').select('n')]);
  const got = Object.fromEntries((st || []).map(r => [r.mountain_id, r.count])); const n = Object.keys(got).length; const claimed = new Set((ms || []).map(r => r.n));
  let filter = 'all';
  const { count: cDone } = guest ? { count: 0 } : await sb.from('hh_course_done').select('*', { count: 'exact', head: true }).eq('user_id', profile.id);
  const s = sheet(`📕 100대 명산 <span style="font-size:14px;color:#8a7a6a">${n}/100 · 코스 ${cDone || 0}/607</span>`, `
    <div style="background:#efe3d2;border-radius:99px;height:12px;overflow:hidden;margin-bottom:8px"><div style="height:100%;width:${n}%;background:linear-gradient(90deg,#5E8C61,#E08A5B)"></div></div>
    ${profile.title ? `<p class="sub" style="margin:0 0 8px">🎖️ 칭호: <b>${esc(profile.title)}</b></p>` : ''}${guest ? '<p class="sub" style="margin:0 0 8px">👀 구경 중 · 산을 누르면 정보와 코스를 볼 수 있어요. 스탬프는 가입 후 모을 수 있어요.</p>' : ''}
    <div id="mi" style="display:flex;gap:6px;overflow-x:auto;margin-bottom:10px"></div>
    <div class="seg" id="ft" style="overflow-x:auto"><button data-f="all" class="on">전체</button>${[1, 2, 3, 4, 5].map(t => `<button data-f="${t}">${'⭐'.repeat(t)}</button>`).join('')}<button data-f="got">정복</button></div>
    <div id="gr" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px"></div>`);
  const mi = $('#mi', s.el);
  MILESTONES.forEach(M => { const ok = n >= M.n, done = claimed.has(M.n); const b = h(`<button class="btn sm ${done ? 'ghost' : ok ? 'green' : 'ghost'}" style="flex:0 0 auto;opacity:${ok || done ? 1 : .55}">${done ? '✅' : ok ? '🎁' : '🔒'} ${M.n}산 · 🌰${M.acorn}</button>`);
    b.onclick = async () => { if (needAuth(`'${M.title}' 칭호 보상을 받으려면 가입이 필요해요`)) return; if (done) return toast(`'${M.title}' 칭호를 이미 받았어요`); if (!ok) return toast(`${M.n - n}개 산을 더 정복하면 '${M.title}' 칭호 + 🌰${M.acorn} + 특별 가구!`); try { await rpc('hh_claim_milestone', { p_n: M.n }); profile.acorns += M.acorn; profile.title = M.title; updHud(); toast(`🎉 '${M.title}' 달성! 🌰${M.acorn} + 특별 가구`); s.close(); openStamps(); } catch (e) { toast(e.message); } };
    mi.appendChild(b); });
  const grid = $('#gr', s.el);
  const draw = () => { grid.innerHTML = ''; MOUNTAINS100.filter(m => filter === 'all' || (filter === 'got' ? got[m.id] : m.tier === +filter)).forEach(m => {
    const c = got[m.id]; const th = THEME[m.theme];
    const b = h(`<button style="border-radius:12px;padding:8px 2px;font-size:11px;line-height:1.3;background:${c ? `linear-gradient(${th.sky[0]},${th.sky[1]})` : '#fff'};border:2px solid ${c ? '#5E8C61' : '#eadcc8'};${c ? '' : 'filter:grayscale(.6);opacity:.75'}"><div style="font-size:18px">${c ? '🏅' : th.item[0]}</div><b style="font-size:12px">${esc(m.name.replace(/\(.+\)/, ''))}</b><br>${'⭐'.repeat(m.tier)}${c > 1 ? `<br>×${c}` : ''}</button>`);
    b.onclick = () => mtnDetail(m, c); grid.appendChild(b); }); };
  s.el.querySelectorAll('#ft button').forEach(b => b.onclick = () => { filter = b.dataset.f; s.el.querySelectorAll('#ft button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
}
function mtnDetail(m, c) {
  const th = THEME[m.theme];
  const s = sheet(`${th.item[0]} ${esc(m.name)}`, `<div class="gb" style="background:linear-gradient(${th.sky[0]}55,${th.sky[1]})">
    <b style="font-size:16px">${esc(m.peak)} ${m.h.toLocaleString()}m</b><br>📍 ${esc(m.region)} · 100대 명산 ${m.no}번<br>✨ ${esc(m.feat)}<br>🎯 난이도 ${TIER[m.tier]}<br>🌰 정복 보상 ${m.reward}${m.minParty > 1 ? `<br>👥 ${m.minParty}명 이상 함께 올라야 정복` : ''}<br>${c ? `🏅 ${c}번 정복했어요` : '아직 정복 전이에요'}</div>
    <p class="sub">난이도가 높을수록 계단 타이밍이 빨라지고 뱀이 자주 나타나며 동료도 쉽게 지쳐요. 팀 목표도 커져요.</p>
    <button class="btn green" id="go">⛰️ 같이 오를 사람 모집하기</button>
    <div class="sub" style="margin:14px 0 6px">🥾 코스 <span id="cn"></span></div><div id="cl">불러오는 중…</div>`);
  $('#go', s.el).onclick = () => { if (needAuth('산행을 모집하려면 가입이 필요해요')) return; s.close(); newEvent(myCrews, m.id); };
  Promise.all([loadCourses(), guest ? { data: [] } : sb.from('hh_course_done').select('course_id,count').eq('user_id', profile.id)]).then(([cs, { data: dn }]) => {
    const done = Object.fromEntries((dn || []).map(r => [r.course_id, r.count])); const list = cs.filter(c => c.mid === m.id).sort((a, b) => a.tier - b.tier || a.min - b.min);
    $('#cn', s.el).textContent = `${list.filter(c => done[c.id]).length}/${list.length} 완주`; const cl = $('#cl', s.el); cl.innerHTML = '';
    list.forEach(c => { const r = h(`<div class="row" style="align-items:flex-start"><div class="t"><b style="font-size:14px">${done[c.id] ? '✅ ' : ''}${esc(c.name)}</b><span>${'⭐'.repeat(c.tier)} · ${c.km}km · 오르막 ${c.asc}m · ${Math.floor(c.min / 60)}시간${c.min % 60 ? ' ' + (c.min % 60) + '분' : ''}${c.kind !== '일반' ? ' · <b>' + c.kind + '</b>' : ''}<br>${esc(c.hl.slice(0, 4).join(' · '))}</span></div><button class="btn sm">번개</button></div>`);
      $('button', r).onclick = () => { if (needAuth('번개 산행을 모집하려면 가입이 필요해요')) return; s.close(); newEvent(myCrews, m.id, c.id); }; cl.appendChild(r); });
  });
}

// ---------- 설정 ----------
function openSettings() {
  if (guest) {
    const s = sheet('⚙️ 설정', `<p class="sub">👀 손님으로 구경 중이에요. 가입하면 창밖 풍경과 내 캐릭터, 오두막 공개 범위를 바꿀 수 있어요.</p>
      <div class="sub" style="margin-bottom:6px">창밖 풍경 (실제 날씨)</div><div class="seg" id="mt" style="flex-wrap:wrap">${MOUNTAINS.map(m => `<button class="${m.id === env.mountain.id ? 'on' : ''}" style="flex:0 0 33%">${m.name}</button>`).join('')}</div>
      <button class="btn" id="su">가입하기</button><button class="link" id="li">이미 계정이 있어요 · 로그인</button>${CREDIT}`);
    s.el.querySelectorAll('#mt button').forEach(b => b.onclick = () => needAuth('창밖 풍경을 바꾸려면 가입이 필요해요'));
    $('#su', s.el).onclick = () => { s.close(); authScreen('signup'); }; $('#li', s.el).onclick = () => { s.close(); authScreen('login'); };
    return;
  }
  const room = world.room; const mine = room?.kind === 'cabin' && room.canEdit;
  const s = sheet('⚙️ 설정', `${mine ? `<div class="sub" style="margin-bottom:6px">내 오두막 공개</div><div class="seg" id="vis"><button data-v="public">전체</button><button data-v="crew">크루만</button><button data-v="private">나만</button></div>` : ''}
    <div class="sub" style="margin-bottom:6px">창밖 풍경 (실제 날씨)</div><div class="seg" id="mt" style="flex-wrap:wrap"></div>
    <div class="sub" style="margin-bottom:6px">내 캐릭터</div><div class="grid3" id="an"></div>
    <button class="btn ghost" id="lo">로그아웃</button>${CREDIT}`);
  if (mine) { const vis = $('#vis', s.el); const set = (v) => vis.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); set(room.row.visibility);
    vis.querySelectorAll('button').forEach(b => b.onclick = async () => { const { error } = await sb.from('hh_rooms').update({ visibility: b.dataset.v }).eq('id', room.id); if (error) return toast(error.message); room.row.visibility = b.dataset.v; set(b.dataset.v); toast('공개 범위를 바꿨어요'); }); }
  const mt = $('#mt', s.el); MOUNTAINS.forEach(m => { const b = h(`<button class="${m.id === env.mountain.id ? 'on' : ''}" style="flex:0 0 33%">${m.name}</button>`); b.onclick = async () => { store.set('mountain', m.id); await loadWeather(m); updHud(); mt.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }; mt.appendChild(b); });
  const an = $('#an', s.el); for (const [k, a] of Object.entries(ANIMALS)) { const b = h(`<button class="pick ${k === profile.animal ? 'on' : ''}"></button>`); b.appendChild(animalCanvas(k)); b.append(a.name); b.onclick = async () => { await sb.from('hh_profiles').update({ animal: k }).eq('id', profile.id); profile.animal = world.me.animal = k; refreshLook(); an.querySelectorAll('.pick').forEach(x => x.classList.toggle('on', x === b)); }; an.appendChild(b); }
  $('#lo', s.el).onclick = async () => { await sb.auth.signOut(); location.reload(); };
}

const CREDIT = '<p class="credit">하이크하우스 · 만든 곳 <a href="https://aurcean.com" target="_blank" rel="noopener">오르션 AURCEAN</a> · 베타 운영 중, 현재 결제 상품 없음<br><a href="https://aurcean.com/terms" target="_blank" rel="noopener">이용약관</a> · <a href="https://aurcean.com/privacy" target="_blank" rel="noopener"><b>개인정보처리방침</b></a> · <a href="https://aurcean.com/refund" target="_blank" rel="noopener">환불정책</a> · <a href="https://aurcean.com/pricing" target="_blank" rel="noopener">가격 안내</a><br><a href="/terms.html" target="_blank" rel="noopener">하이크하우스 이용약관</a> · <a href="/privacy.html" target="_blank" rel="noopener">하이크하우스 개인정보처리방침</a><br>대표 권택준 · 사업자등록번호 609-35-66228 · 통신판매업 신고 제2026-화성동탄-0462호<br>경기도 화성시 동탄구 동탄감배산로 143 유림노르웨이숲 202동 1901호 · 전화 0502-1918-0704 · matthew@aurcean.com · 호스팅 Cloudflare, Inc.</p>';
function grade(p) { const v = (p.hikes || 0) - 2 * (p.noshows || 0); return v >= 50 ? { ico: '🏔️', name: '산신령' } : v >= 20 ? { ico: '🌲', name: '산벗' } : v >= 5 ? { ico: '🥾', name: '산린이' } : { ico: '🌱', name: '새싹' }; }

// ---------- 시작 ----------
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { // 구경 모드: 바로 라운지
    guest = true; const ks = Object.keys(ANIMALS); const gid = store.get('gid') || ('guest-' + Math.random().toString(36).slice(2, 8)); store.set('gid', gid);
    profile = { id: gid, nickname: '손님' + gid.slice(-3), animal: ks[Math.random() * ks.length | 0], outfit: { pack: COLORS[1] }, acorns: 0, hikes: 0, noshows: 0 };
    return startGame();
  }
  const { data } = await sb.from('hh_profiles').select('*').eq('id', session.user.id).maybeSingle();
  if (!data) return setupScreen();
  profile = data; startGame();
}
let booted = false;
sb.auth.onAuthStateChange((ev) => {
  if (ev === 'PASSWORD_RECOVERY') { const pw = prompt('새 비밀번호 (6자 이상)'); if (pw) sb.auth.updateUser({ password: pw }).then(({ error }) => toast(error ? error.message : '비밀번호를 바꿨어요')); }
  if (ev === 'SIGNED_IN' && booted && (guest || !world.me)) location.reload();
});
boot().then(() => booted = true);
