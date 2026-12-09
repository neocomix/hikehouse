// 가상 산행: 버스 → 4구간 미션 → 정상 단체사진 → 뒤풀이 (약 7분, 시작 시각 기준으로 모두 같은 단계)
import { sb, rpc } from './supa.js';
import { drawAnimal } from './art.js';

import { MTN, THEME, quizFor, TIER } from './mountains.js';
export const MTNS = MTN;
const COMMON_Q = [['산에서 길을 잃었을 때 가장 먼저 할 일은?', ['왔던 길로 되돌아가기', '계곡 따라 내려가기', '무조건 뛰기'], 0], ['하산할 때 무릎을 보호하려면?', ['스틱 사용', '뛰어 내려가기', '맨발'], 0], ['다음 중 진달래과 꽃은?', ['철쭉', '민들레', '해바라기'], 0], ['등산할 때 물 마시는 요령은?', ['조금씩 자주', '정상에서 한 번에', '안 마시기'], 0], ['국립공원에서 하면 안 되는 것은?', ['취사', '사진 찍기', '인사하기'], 0], ['리본(시그널기)은 왜 달까?', ['길 표시', '장식', '날씨 예보'], 0]];

// 코스별 일정: 길이·구간 수는 코스 소요시간에 비례 (5~12분, 종주는 최대 20분)
const TYPES = ['s1', 's2', 's3', 's4'];
const TNAME = { s1: '🪜', s2: '🪧', s3: '🌿', s4: '💦' };
export function buildPlan(ev, course) {
  const sec = ev.course_sec || 420; const hl = course?.hl?.length ? course.hl : ['숲길', '갈림길', '능선', '깔딱고개'];
  const hut = course?.kind === '대피소';
  const segTotal = sec - 45 - 120 - (hut ? 75 : 0); const n = Math.max(4, Math.min(14, Math.round(segTotal / 60))); const d = segTotal / n;
  const P = [{ s: -300, k: 'board', label: '🚌 버스 탑승 대기' }, { s: 0, k: 'bus', label: '🚌 산으로 이동 중' }];
  let t = 45;
  for (let i = 0; i < n; i++) {
    if (hut && i === Math.floor(n / 2)) { P.push({ s: t, k: 'hut', label: '🌙 대피소에서 하룻밤' }); t += 75; }
    const k = TYPES[i % 4]; P.push({ s: t, k, label: `${TNAME[k]} ${hut ? (i < n / 2 ? '1일차' : '2일차') + ' · ' : ''}${i + 1}구간 · ${hl[i % hl.length]}` }); t += d;
  }
  P.push({ s: t, k: 'summit', label: '⛰️ 정상!' }, { s: t + 60, k: 'party', label: '🍶 하산 · 뒤풀이' }, { s: t + 120, k: 'end', label: '산행 종료' });
  return P;
}
export function hikePhase(ev, P = buildPlan(ev)) { const t = (Date.now() - new Date(ev.meet_at)) / 1000; let p = null; for (const x of P) if (t >= x.s) p = x; return { p: p ? p.k : 'before', ph: p, t }; }

export function startHike(ev, me, H, course = null) {
  const PLAN = buildPlan(ev, course);
  const m = MTN[ev.mountain_id] || MTN.m010; const th = THEME[m.theme] || THEME.forest; m.sky = th.sky; const T = Math.max(m.tier, ev.course_tier || 1);
  const root = H.h(`<div class="zen" style="background:#000"><canvas></canvas>
    <div class="hud" style="flex-direction:column;align-items:stretch;gap:6px"><div style="display:flex;gap:6px"><span class="pill" id="ph" style="overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1"></span><span class="pill" id="sc">⭐ 0</span><button class="pill" id="ex">나가기</button></div>
    <div style="background:#fff8ee55;border-radius:99px;height:10px;overflow:hidden"><div id="tp" style="height:100%;width:0;background:#E08A5B;transition:width .4s"></div></div><div style="font-size:11px;color:#fff;text-shadow:0 1px 2px #000" id="tl"></div></div>
    <div id="ms" style="position:absolute;left:0;right:0;bottom:0;background:var(--cream);border-radius:20px 20px 0 0;padding:14px 14px calc(env(safe-area-inset-bottom) + 14px);min-height:190px"></div></div>`);
  document.getElementById('ui').appendChild(root);
  const cv = root.querySelector('canvas'), g = cv.getContext('2d'), $ = (s) => root.querySelector(s), ms = $('#ms');
  const fit = () => { cv.width = cv.clientWidth * 2; cv.height = cv.clientHeight * 2; }; fit(); addEventListener('resize', fit);
  let score = 0, phase = null, finished = false, raf, tired = false, segDone = {};
  const people = new Map(); // id -> {nick, animal, color, score, emote}
  const self = { id: me.id, nick: me.nick, animal: me.animal, color: me.color, score: 0 };
  const ch = sb.channel('hh-hike-' + ev.id, { config: { presence: { key: me.id }, broadcast: { self: false } } });
  ch.on('presence', { event: 'sync' }, () => { const st = ch.presenceState(); for (const [k, a] of Object.entries(st)) if (k !== me.id && !people.has(k)) people.set(k, { ...a[0] }); for (const k of [...people.keys()]) if (!st[k]) people.delete(k); });
  ch.on('broadcast', { event: 's' }, ({ payload: p }) => { const o = people.get(p.id); if (o) { o.score = p.score; o.tired = p.tired; } });
  ch.on('broadcast', { event: 'e' }, ({ payload: p }) => { const o = people.get(p.id); if (o) o.emote = { t: p.t, until: performance.now() + 3500 }; });
  ch.on('broadcast', { event: 'help' }, ({ payload: p }) => { if (p.to === me.id && tired) { tired = false; add(2); H.toast(`🤝 ${p.nick}님이 끌어줬어요!`); } });
  ch.subscribe(async (s) => { if (s === 'SUBSCRIBED') await ch.track(self); });
  const sync = setInterval(() => ch.send({ type: 'broadcast', event: 's', payload: { id: me.id, score, tired } }), 1500);
  const emote = (t) => { self.emote = { t, until: performance.now() + 3500 }; ch.send({ type: 'broadcast', event: 'e', payload: { id: me.id, t } }); };
  function add(n) { score = Math.max(0, score + n); self.score = score; $('#sc').textContent = `⭐ ${score}`; }
  const all = () => [self, ...people.values()];
  const nSeg = PLAN.filter(x => /^s\d/.test(x.k)).length; const teamTarget = () => Math.round((30 + T * 9) * nSeg / 4) * all().length;
  const teamScore = () => all().reduce((a, p) => a + (p.score || 0), 0);

  // ---------- 장면 그리기 ----------
  function draw(now) {
    const W = cv.width, Hh = cv.height, t = now / 1000; g.setTransform(1, 0, 0, 1, 0, 0);
    const ps = all(); const prog = Math.min(1, teamScore() / teamTarget());
    if (phase === 'board' || phase === 'bus' || phase === 'before') {
      // 버스 창밖
      const sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, m.sky[0]); sky.addColorStop(1, m.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
      const sp = phase === 'bus' ? 1 : 0.05;
      const ridge = (col, base, amp, f, speed) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, Hh); for (let x = 0; x <= W; x += 10) g.lineTo(x, Hh * base - Math.abs(Math.sin((x + t * speed * sp * 300) * f)) * amp); g.lineTo(W, Hh); g.fill(); };
      ridge('#9db4bf', 0.42, Hh * 0.12, 0.003, 0.2); ridge('#6f9478', 0.5, Hh * 0.08, 0.006, 0.6); g.fillStyle = '#7a7a7a'; g.fillRect(0, Hh * 0.52, W, Hh * 0.04);
      for (let i = 0; i < 8; i++) { const x = ((i * 260 - t * 900 * sp) % (W + 200) + W + 200) % (W + 200) - 100; g.fillStyle = '#3f5e45'; g.beginPath(); g.moveTo(x, Hh * 0.38); g.lineTo(x - 40, Hh * 0.52); g.lineTo(x + 40, Hh * 0.52); g.fill(); }
      // 버스 내부 + 좌석에 앉은 사람들
      g.fillStyle = '#e9dcc7'; g.fillRect(0, Hh * 0.56, W, Hh); g.fillStyle = '#6b4a2b'; g.fillRect(0, Hh * 0.08, W, 26); g.fillRect(0, Hh * 0.54, W, 30);
      ps.slice(0, 8).forEach((p, i) => { const x = W * (0.12 + (i % 4) * 0.25), y = Hh * (0.68 + Math.floor(i / 4) * 0.12); g.fillStyle = '#5E8C61'; g.beginPath(); g.roundRect(x - 50, y - 70, 100, 90, 14); g.fill(); g.save(); g.translate(x, y); g.scale(2.2, 2.2); drawAnimal(g, p.animal, 0, 0, 0, t, false, 'sit', p.color); g.restore(); label(p, x, y - 130); });
    } else {
      // 등산로: 진행도만큼 고도 상승
      const alt = phase === 'summit' || phase === 'party' || phase === 'end' ? 1 : prog;
      const sky = g.createLinearGradient(0, 0, 0, Hh); sky.addColorStop(0, m.sky[0]); sky.addColorStop(1, m.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
      const ridge = (col, base, amp, f, off) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, Hh); for (let x = 0; x <= W; x += 10) g.lineTo(x, Hh * (base + alt * 0.18) - Math.abs(Math.sin((x + off) * f)) * amp - Math.sin((x + off) * f * 2.6) * amp * 0.3); g.lineTo(W, Hh); g.fill(); };
      ridge('#a9bccb', 0.35, Hh * 0.14, 0.0025, 0); ridge('#8aa596', 0.45, Hh * 0.1, 0.004, 300);
      if (phase === 'hut') { g.fillStyle = '#0e1530cc'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { g.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t + i)); g.fillRect((i * 97) % W, (i * 53) % (Hh * 0.5), 3, 3); } g.globalAlpha = 1; }
      if (phase === 'summit' || phase === 'party') { // 운해
        g.fillStyle = '#ffffffcc'; for (let i = 0; i < 6; i++) { const x = ((i * 300 + t * 20) % (W + 400)) - 200; g.beginPath(); g.ellipse(x, Hh * 0.55, 220, 50, 0, 0, 7); g.fill(); } }
      g.fillStyle = '#5d7d58'; g.beginPath(); g.moveTo(0, Hh); g.lineTo(0, Hh * 0.62); g.quadraticCurveTo(W * 0.5, Hh * (0.5 - alt * 0.05), W, Hh * 0.62); g.lineTo(W, Hh); g.fill();
      // 나무가 아래로 흘러감
      for (let i = 0; i < 10; i++) { const y = ((i * 140 + alt * 3000) % (Hh * 0.5)) + Hh * 0.58, x = (i % 2 ? 0.08 : 0.86) * W + Math.sin(i) * 40; g.fillStyle = '#2f5a3a'; g.beginPath(); g.moveTo(x, y - 120); g.lineTo(x - 45, y); g.lineTo(x + 45, y); g.fill(); }
      if (phase === 'summit' || phase === 'party' || phase === 'end') { g.fillStyle = '#8d8679'; g.beginPath(); g.roundRect(W / 2 - 90, Hh * 0.42, 180, 160, 30); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(m.peak, W / 2, Hh * 0.42 + 70); g.font = '30px sans-serif'; g.fillText(`${m.h.toLocaleString()}m`, W / 2, Hh * 0.42 + 115); }
      ps.forEach((p, i) => { const n = ps.length; const x = W * (0.15 + (n === 1 ? 0.35 : i / (n - 1) * 0.7)); const y = Hh * 0.72 + (i % 2) * 40; g.save(); g.translate(x, y); g.scale(2.4, 2.4); drawAnimal(g, p.animal, 0, 0, 0, t, /^s\d/.test(phase), p.tired ? null : (phase === 'party' || phase === 'summit') ? 'wave' : null, p.color); g.restore(); label(p, x, y - 140); if (p.tired) { g.font = '40px sans-serif'; g.fillText('💦', x + 40, y - 100); } });
    }
    raf = requestAnimationFrame(draw);
  }
  function label(p, x, y) { g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; const w = g.measureText(p.nick).width + 24; g.fillStyle = '#fff8eedd'; g.beginPath(); g.roundRect(x - w / 2, y - 26, w, 36, 18); g.fill(); g.fillStyle = '#3a2e25'; g.fillText(p.nick, x, y + 1); if (p.emote && p.emote.until > performance.now()) { g.font = '60px sans-serif'; g.fillText(p.emote.t, x, y - 40); } }

  // ---------- 미션 ----------
  let missionTimer;
  function setMission(p) {
    clearInterval(missionTimer); ms.innerHTML = '';
    const row = (html) => { const d = H.h(html); ms.appendChild(d); return d; };
    if (p === 'before') { const left = Math.max(0, Math.ceil(-hikePhase(ev).t - 300)); row(`<div style="text-align:center"><b>출발 ${Math.ceil(left / 60)}분 전부터 탑승할 수 있어요</b><p class="sub">조금만 기다려요</p></div>`); }
    if (p === 'board') { row(`<div><b>🚌 ${m.name} 가는 버스</b><p class="sub" style="margin:4px 0 10px">출발까지 기다리는 동안 인사 나눠요</p></div>`); emoBar(['👋', '😄', '🥾', '☕']); }
    if (p === 'bus') { row(`<div><b>🛣️ 휴게소 간식 고르기</b><p class="sub" style="margin:4px 0 10px">하나 고르면 ⭐+3</p></div>`); const b = row('<div style="display:flex;gap:8px"></div>'); ['🍢 어묵', '🥔 감자', '🌭 소떡소떡', '☕ 커피'].forEach(x => { const k = H.h(`<button class="btn sm ghost" style="flex:1">${x}</button>`); k.onclick = () => { if (segDone.bus) return; segDone.bus = 1; add(3); emote(x.split(' ')[0]); b.innerHTML = `<p class="sub">${x} 먹고 힘내요!</p>`; }; b.appendChild(k); }); }
    if (p === 's1') { // 타이밍
      const zone = 28 - T * 3; row('<div><b>🪜 돌계단 오르기</b><p class="sub" style="margin:4px 0 8px">초록 칸에 맞춰 탭! 성공하면 ⭐+2</p></div>');
      const bar = row(`<div style="position:relative;height:34px;background:#efe3d2;border-radius:10px;overflow:hidden;margin-bottom:10px"><div style="position:absolute;left:${50 - zone / 2}%;width:${zone}%;top:0;bottom:0;background:#9cc89c"></div><div id="mk" style="position:absolute;width:6px;top:0;bottom:0;background:#3a2e25;left:0"></div></div>`);
      const btn = row('<button class="btn">👣 한 발!</button>'); let pos = 0, dir = 1, speed = 1 + T * 0.25;
      missionTimer = setInterval(() => { pos += dir * speed; if (pos > 100 || pos < 0) dir *= -1; bar.querySelector('#mk').style.left = Math.max(0, Math.min(97, pos)) + '%'; }, 16);
      btn.onclick = () => { if (Math.abs(pos - 50) <= zone / 2) { add(2); speed = Math.min(2 + T * 0.4, speed + 0.12); btn.textContent = '👣 좋아요!'; } else { btn.textContent = '😵 휘청!'; speed = Math.max(1 + T * 0.2, speed - 0.2); } };
    }
    if (p === 's2') { // 퀴즈
      const pool = [...quizFor(m), ...COMMON_Q.sort(() => Math.random() - 0.5).slice(0, 3)].sort(() => Math.random() - 0.5); let i = 0;
      const box = row('<div></div>');
      const ask = () => { const [q, opts, ans] = pool[i % pool.length]; box.innerHTML = `<b>🪧 ${q}</b><div style="display:grid;gap:8px;margin-top:10px"></div>`; const order = opts.map((o, k) => [o, k]).sort(() => Math.random() - 0.5);
        order.forEach(([o, k]) => { const b = H.h(`<button class="btn ghost">${o}</button>`); b.onclick = () => { if (k === ans) { add(5); H.toast('정답! ⭐+5'); } else H.toast(`아쉬워요 · 정답: ${opts[ans]}`); i++; ask(); }; box.lastElementChild.appendChild(b); }); };
      ask();
    }
    if (p === 's3') { // 수집
      row(`<div><b>🌿 ${th.label}길 줍깅</b><p class="sub" style="margin:4px 0 6px">🌰 도토리 · ${th.item[0]} · 🗑️ 쓰레기를 톡! 🐍 뱀은 피하기</p></div>`);
      const field = row('<div style="position:relative;height:150px;background:#dfe9d4;border-radius:14px;overflow:hidden"></div>');
      missionTimer = setInterval(() => { const kinds = [['🌰', 2], th.item, ['🗑️', 3], ['🐍', -4]]; const [e, v] = kinds[Math.random() < 0.08 + T * 0.05 ? 3 : Math.random() * 3 | 0]; const it = H.h(`<button style="position:absolute;font-size:34px;background:none;left:${Math.random() * 82}%;top:${Math.random() * 70}%">${e}</button>`); it.onclick = () => { add(v); it.textContent = v > 0 ? `+${v}` : '😱'; it.style.fontSize = '18px'; it.onclick = null; setTimeout(() => it.remove(), 400); }; field.appendChild(it); setTimeout(() => it.remove(), 1900 - T * 150); }, 600 - T * 30);
    }
    if (p === 's4') { // 협동
      row('<div><b>💦 깔딱고개 · 서로 끌어주기</b><p class="sub" style="margin:4px 0 8px">지친 동료(💦)를 끌어주면 ⭐+4 · 버튼을 연타해 올라가요</p></div>');
      const list = row('<div style="display:flex;gap:6px;flex-wrap:wrap;min-height:40px;margin-bottom:8px"></div>');
      const climb = row('<button class="btn">🧗 영차! (연타)</button>'); let taps = 0;
      climb.onclick = () => { if (tired) return H.toast('지쳤어요… 동료가 끌어주길 기다리거나 잠깐 쉬어가요'); if (++taps % 3 === 0) add(1); };
      missionTimer = setInterval(() => {
        if (!tired && Math.random() < 0.05 + T * 0.03) { tired = true; setTimeout(() => { tired = false; }, 7000); }
        list.innerHTML = ''; const tiredOnes = [...people.entries()].filter(([, o]) => o.tired);
        if (!people.size && Math.random() < 0.15) tiredOnes.push(['npc', { nick: '지나가던 등산객' }]);
        tiredOnes.forEach(([id, o]) => { const b = H.h(`<button class="btn sm green">🤝 ${H.esc(o.nick)} 끌어주기</button>`); b.onclick = () => { add(4); if (id !== 'npc') ch.send({ type: 'broadcast', event: 'help', payload: { to: id, nick: me.nick } }); else people.delete('npc'); b.remove(); emote('🤝'); }; list.appendChild(b); });
        if (!tiredOnes.length) list.innerHTML = `<span class="sub">${tired ? '😮‍💨 지쳤어요! 동료를 기다려요' : '모두 씩씩하게 올라가는 중'}</span>`;
      }, 1000);
    }
    if (p === 'hut') {
      row('<div><b>🌙 대피소의 밤</b><p class="sub" style="margin:4px 0 8px">침낭 펴고, 라면 끓이고, 별 보며 내일을 준비해요</p></div>');
      const b = row('<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"></div>'); const done = {};
      [['🛏️ 침낭 펴기', 3], ['🍜 라면 끓이기', 3], ['🔦 헤드랜턴 충전', 2], ['⭐ 별 보기', 2]].forEach(([x, v]) => { const k = H.h(`<button class="btn ghost">${x}</button>`); let taps = 0; k.onclick = () => { if (done[x]) return; if (++taps >= 5) { done[x] = 1; add(v); emote(x.split(' ')[0]); k.textContent = '✅ ' + x.slice(2); } else k.textContent = `${x} ${'·'.repeat(taps)}`; }; b.appendChild(k); });
    }
    if (p === 'summit') {
      row(`<div><b>⛰️ ${m.name} ${m.peak} 도착!</b><p class="sub" style="margin:4px 0 10px">${teamScore() >= teamTarget() ? (all().length >= m.minParty ? '🎉 팀 목표 달성! 정복 성공 — 스탬프가 찍혀요' : `팀 목표는 달성! 하지만 이 산은 ${m.minParty}명 이상 모여야 정복할 수 있어요`) : '팀 목표 미달… 정상은 밟았지만 정복 스탬프는 다음 기회에'}</p></div>`);
      emoBar(['🙌 야호!', '📸', '🥹', '🍫']);
      const b = row('<button class="btn green" style="margin-top:8px">📸 단체 인증샷 저장·공유</button>'); b.onclick = groupPhoto;
    }
    if (p === 'party') {
      finish();
      row('<div><b>🍶 하산 후 뒤풀이</b><p class="sub" style="margin:4px 0 10px">메뉴를 시키면 캐릭터 머리 위에 떠요</p></div>');
      emoBar(['🥞 파전', '🍶 막걸리', '🍲 도토리묵', '🍜 라면', '🍗 백숙']);
    }
    if (p === 'end') { finish(); row(`<div style="text-align:center"><b>오늘 산행 끝! 수고 많았어요 🌿</b><p class="sub">스탬프북에서 내 명산 기록을 확인해 보세요</p></div>`); const b = row('<button class="btn">라운지로 돌아가기</button>'); b.onclick = close; }
  }
  function emoBar(list) { const d = H.h('<div style="display:flex;gap:6px;flex-wrap:wrap"></div>'); list.forEach(x => { const b = H.h(`<button class="btn sm ghost">${x}</button>`); b.onclick = () => emote(x.split(' ')[0]); d.appendChild(b); }); ms.appendChild(d); }
  async function finish() {
    if (finished) return; finished = true;
    try { const r = await rpc('hh_hike_finish', { p_event: ev.id, p_score: score, p_team: teamScore() >= teamTarget() }); const gain = Math.abs(r); H.onAcorn?.(gain); H.toast(r > 0 ? `🎉 ${m.name} 정복! 도토리 +${gain} · 스탬프 획득` : `하산 완료 · 도토리 +${gain} (정복 실패, 스탬프 없음)`); } catch (e) { H.toast(e.message); }
  }
  async function groupPhoto() {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
    const sky = x.createLinearGradient(0, 0, 0, 1350); sky.addColorStop(0, m.sky[0]); sky.addColorStop(1, m.sky[1]); x.fillStyle = sky; x.fillRect(0, 0, 1080, 1350);
    x.fillStyle = '#a9bccb'; x.beginPath(); x.moveTo(0, 900); for (let i = 0; i <= 1080; i += 10) x.lineTo(i, 640 - Math.abs(Math.sin(i * 0.004)) * 180); x.lineTo(1080, 1350); x.lineTo(0, 1350); x.fill();
    x.fillStyle = '#ffffffcc'; for (let i = 0; i < 5; i++) { x.beginPath(); x.ellipse(i * 260, 760, 230, 50, 0, 0, 7); x.fill(); }
    x.fillStyle = '#5d7d58'; x.fillRect(0, 900, 1080, 450);
    x.fillStyle = '#8d8679'; x.beginPath(); x.roundRect(390, 520, 300, 300, 50); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 80px sans-serif'; x.fillText(m.peak, 540, 650); x.font = '50px sans-serif'; x.fillText(`${m.h.toLocaleString()}m`, 540, 730);
    const ps = all(); ps.forEach((p, i) => { const n = ps.length, cols = Math.min(n, 6); const r = Math.floor(i / 6), col = i % 6; const px = 540 + (col - (Math.min(n - r * 6, 6) - 1) / 2) * 160, py = 1010 + r * 150; x.save(); x.translate(px, py); x.scale(3.2, 3.2); drawAnimal(x, p.animal, 0, 0, 0, 0, false, 'wave', p.color); x.restore(); x.font = 'bold 30px sans-serif'; x.fillStyle = '#fff'; x.fillText(p.nick, px, py + 45); void cols; });
    x.fillStyle = '#3a2e25'; x.font = 'bold 56px sans-serif'; x.fillText(ev.title.slice(0, 22), 540, 110); x.font = '36px sans-serif'; x.fillText(`${new Date().toLocaleDateString('ko-KR')} · ${ps.length}명 함께 정상 🙌`, 540, 170);
    x.font = 'bold 34px sans-serif'; x.fillStyle = '#fff'; x.fillText('🏕️ 하이크하우스', 540, 1310);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); const file = new File([blob], 'summit.png', { type: 'image/png' });
    try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], text: `${m.name} ${m.peak} 정상! 🏔️ ${location.origin}` }); } catch { return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'summit.png'; a.click();
  }
  let curPh = null;
  const tick = setInterval(() => {
    const { p, ph, t } = hikePhase(ev, PLAN); const idx = PLAN.indexOf(ph); const next = PLAN[idx + 1];
    if (ph !== curPh) { curPh = ph; phase = p; $('#ph').textContent = `${m.name} ${'⭐'.repeat(T)} · ${ph?.label || '출발 전'}`; setMission(p); }
    $('#tl').textContent = next && ph ? `다음 단계까지 ${Math.max(0, Math.ceil(next.s - t))}초 · 팀 진행 ${Math.min(100, Math.round(teamScore() / teamTarget() * 100))}%` : '';
    $('#tp').style.width = Math.min(100, teamScore() / teamTarget() * 100) + '%';
  }, 500);
  raf = requestAnimationFrame(draw);
  function close() { clearInterval(tick); clearInterval(sync); clearInterval(missionTimer); cancelAnimationFrame(raf); sb.removeChannel(ch); root.remove(); }
  $('#ex').onclick = () => { if (/^s\d/.test(phase || '') && !confirm('지금 나가면 완주를 못 할 수 있어요. 나갈까요?')) return; close(); };
}
