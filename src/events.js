// 산행 게시판: 공지 · 참석 신청/취소 · 대기 · 버스 좌석 · 회비 확인 · 조편성
import { sb, rpc } from './supa.js';
import { MTNS, startHike, hikePhase } from './hike.js';
import { MOUNTAINS100, TIER } from './mountains.js';
let H; // {h, esc, $, sheet, toast, profile, crews}
let COURSES = null;
export async function loadCourses() { if (!COURSES) COURSES = await fetch('/courses.json').then(r => r.json()).catch(() => []); return COURSES; }
export const courseSec = (c) => !c ? 420 : Math.round(Math.min(c.kind === '종주' ? 1200 : 720, Math.max(300, 240 + c.min * 0.9)));
export function initEvents(helpers) { H = helpers; }
// 구경하는 사람(손님·크루 없는 회원)이 읽을 수 있는 공개 컬럼
// hh_public_events 뷰와 컬럼이 일치해야 함 (user_id·notes·created_by 같은 개인정보는 빠져 있음)
const EV_COLS = 'id,crew_id,title,mountain,meet_at,fee,capacity,bus_seats,status,mountain_id,course_id,course_tier,course_sec,course_name';

const fmt = (d) => new Date(d).toLocaleString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });

// 구경 모드: 손님이거나, 가입했지만 아직 크루에 들어가지 않은 회원.
// 두 경우 모두 공개된 산행 전체를 본다(참석·신청 같은 행동만 가입·크루 가입이 필요).
export function spectatorMode(crewFilter = null) {
  return H.guest() || (!crewFilter && H.crews().length === 0);
}

export async function openBoard(crewFilter = null) {
  const { h, esc, $, sheet } = H;
  const guest = H.guest(); let crews = crewFilter ? [crewFilter] : H.crews();
  const spectator = spectatorMode(crewFilter);
  const hint = !spectator ? '' : guest
    ? '<p class="sub">👀 구경 중 · 공지를 누르면 자세히 볼 수 있어요. 참석 신청은 가입한 뒤에!</p>'
    : '<p class="sub">👀 아직 가입한 크루가 없어요 · 공개 산행은 둘러볼 수 있고, 참석은 크루 가입 후에 가능해요!</p>';
  const s = sheet('📌 산행 게시판', `${hint}<div id="l">불러오는 중…</div><button class="btn green" id="nw" style="margin-top:12px">＋ 산행 공지 올리기</button>`);
  if (spectator) {
    $('#nw', s.el).onclick = guest ? () => H.needAuth('산행 공지를 올리려면 가입이 필요해요') : () => { s.close(); H.openCrews?.(); };
    const { data } = await sb.from('hh_crews').select('id,name,color'); crews = data || [];
  }
  const since = new Date(Date.now() - 3 * 3600000).toISOString();
  const EVQ = spectator ? EV_COLS : '*'; let q = sb.from(spectator ? 'hh_public_events' : 'hh_events').select(EVQ); if (!spectator) q = q.in('crew_id', crews.map(c => c.id));
  const { data: evs } = await q.gte('meet_at', since).neq('status', 'cancelled').order('meet_at');
  const ids = (evs || []).map(e => e.id);
  const { data: js } = ids.length ? await sb.from(spectator ? 'hh_public_event_joins' : 'hh_event_joins').select(spectator ? 'event_id,status' : 'event_id,user_id,status').in('event_id', ids) : { data: [] };
  const l = $('#l', s.el); l.innerHTML = evs?.length ? '' : `<p class="sub">${spectator ? (guest ? '지금 모집 중인 산행이 없어요. 가입하고 첫 공지를 올려보세요 ⛰️' : '지금 공개된 산행이 없어요. 크루에 들어가면 우리 크루 산행이 여기에 모여요 ⛰️') : '다가오는 산행이 없어요. 첫 공지를 올려보세요 ⛰️'}</p>`;
  for (const e of evs || []) {
    const mine = !spectator && js.find(j => j.event_id === e.id && j.user_id === H.profile().id && j.status !== 'cancelled');
    const n = js.filter(j => j.event_id === e.id && j.status === 'joined').length;
    const crew = crews.find(c => c.id === e.crew_id);
    const r = h(`<div class="row"><span style="width:10px;height:38px;border-radius:5px;background:${crew?.color || '#5E8C61'}"></span><div class="t"><b>${esc(e.title)}</b><span>${MTNS[e.mountain_id]?.name || ''} · ${fmt(e.meet_at)} · ${esc(crew?.name || '')} · ${n}/${e.capacity}명</span></div>${mine ? `<span class="pill" style="font-size:11px">${mine.status === 'joined' ? '참석' : '대기'}</span>` : ''}</div>`);
    r.onclick = () => { s.close(); openEvent(e.id); }; l.appendChild(r);
  }
  if (!spectator) $('#nw', s.el).onclick = () => { s.close(); newEvent(crews); };
}

export async function newEvent(crews = H.crews(), preset = null, presetCourse = null) {
  if (!crews.length) return H.toast('먼저 크루를 만들거나 가입해 주세요');
  const { $, sheet, toast } = H;
  const d = new Date(Date.now() + 30 * 60000); d.setSeconds(0, 0); d.setMinutes(Math.ceil(d.getMinutes() / 10) * 10);
  const local = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const s = sheet('⛰️ 가상 산행 모집', `
    <p class="sub">정한 시간에 다 같이 버스를 타고 출발해요. 약 7분간 미션을 깨며 정상까지! 완주하면 참가비를 돌려받고 산마다 도토리도 받아요.</p>
    <select class="field" id="cr">${crews.map(c => `<option value="${c.id}">${H.esc(c.name)}</option>`).join('')}</select>
    <select class="field" id="mt">${[1, 2, 3, 4, 5].map(t => `<optgroup label="${TIER[t]}">${MOUNTAINS100.filter(m => m.tier === t).map(m => `<option value="${m.id}" ${preset === m.id ? 'selected' : ''}>${m.name} ${m.h}m · 보상 🌰${m.reward}${m.minParty > 1 ? ` · ${m.minParty}인 이상` : ''}</option>`).join('')}</optgroup>`).join('')}</select>
    <select class="field" id="co"></select>
    <input class="field" id="tt" maxlength="60" placeholder="제목 (예: 불금 야간 관악산 번개)">
    <input class="field" id="at" type="datetime-local" value="${local}">
    <div style="display:flex;gap:8px"><label style="flex:1;font-size:12px;color:#8a7a6a">정원<input class="field" id="cp" type="number" value="20"></label><label style="flex:1;font-size:12px;color:#8a7a6a">버스 좌석<input class="field" id="bs" type="number" value="25"></label><label style="flex:1;font-size:12px;color:#8a7a6a">참가비 🌰<input class="field" id="fe" type="number" value="5"></label></div>
    <textarea class="field" id="nt" rows="2" placeholder="한마디 (예: 정상에서 단체사진 찍어요!)"></textarea>
    <button class="btn" id="go">모집 공지 올리기</button>`);
  const cs = await loadCourses(); const co = $('#co', s.el);
  const fillCourses = () => { const list = cs.filter(c => c.mid === $('#mt', s.el).value).sort((a, b) => a.tier - b.tier || a.min - b.min);
    co.innerHTML = `<option value="">코스 자유 (7분)</option>` + list.map(c => `<option value="${c.id}" ${presetCourse === c.id ? 'selected' : ''}>${'⭐'.repeat(c.tier)} ${H.esc(c.name)} · ${c.km}km · ${Math.floor(c.min / 60)}시간${c.min % 60 ? (c.min % 60) + '분' : ''}${c.kind !== '일반' ? ' · ' + c.kind : ''}</option>`).join(''); };
  $('#mt', s.el).onchange = fillCourses; fillCourses();
  $('#go', s.el).onclick = async () => {
    const v = (id) => $('#' + id, s.el).value.trim(); const m = MTNS[v('mt')]; const c = cs.find(x => x.id === v('co'));
    const at = new Date(v('at')); if (at < Date.now() + 60000) return toast('출발 시각은 지금부터 1분 뒤로 정해주세요');
    const row = { crew_id: v('cr'), mountain_id: v('mt'), course_id: c?.id || null, course_name: c?.name || null, course_tier: c?.tier || m.tier, course_sec: courseSec(c), title: v('tt') || (c ? `${m.name} ${c.name}` : `${m.name} ${m.peak} 같이 가요`), mountain: m.name, meet_at: at.toISOString(), capacity: Math.max(1, +v('cp') || 20), bus_seats: Math.min(60, Math.max(0, +v('bs') || 0)), fee: Math.max(0, +v('fe') || 0), notes: v('nt') || null, created_by: H.profile().id };
    const { data, error } = await sb.from('hh_events').insert(row).select().single();
    if (error) return toast(error.message);
    s.close(); toast('모집 공지를 올렸어요! 단톡방에도 공유해 보세요'); openEvent(data.id);
  };
}

export async function openEvent(id) {
  const { h, esc, $, sheet, toast } = H; const me = H.profile().id; const guest = H.guest();
  const spectator = spectatorMode(); // 손님이거나 아직 크루에 없는 회원 = 구경 모드
  const s = sheet('⛰️ 산행', '<div id="b">불러오는 중…</div>');
  let rt;
  const load = async () => {
    const [{ data: e }, { data: js0 }] = await Promise.all([
      sb.from(spectator ? 'hh_public_events' : 'hh_events').select(spectator ? EV_COLS : '*').eq('id', id).single(),
      spectator ? sb.from('hh_public_event_joins').select('event_id,status,seat').eq('event_id', id) : sb.from('hh_event_joins').select('*').eq('event_id', id).order('joined_at'),
    ]);
    const js = js0 || [];
    if (!e) return $('#b', s.el).innerHTML = '<p class="sub">공지를 찾을 수 없어요</p>';
    const uids = spectator ? [] : js.map(j => j.user_id); const { data: ps } = uids.length ? await sb.from('hh_profiles').select('id,nickname,animal').in('id', uids) : { data: [] };
    const nm = Object.fromEntries((ps || []).map(p => [p.id, p.nickname]));
    const mt = MTNS[e.mountain_id] || MTNS.m010; const ph = hikePhase(e); if (!spectator && ph.t > 5400 && e.status !== 'closed') rpc('hh_hike_settle', { p_event: id }).catch(() => {});
    const crew = H.crews().find(c => c.id === e.crew_id); const mgr = e.created_by === me || crew?.owner_id === me;
    const joined = js.filter(j => j.status === 'joined'), waiting = js.filter(j => j.status === 'waiting'); const mine = spectator ? null : js.find(j => j.user_id === me && j.status !== 'cancelled');
    const b = $('#b', s.el); b.innerHTML = '';
    b.appendChild(h(`<div>
      <h3 style="margin:0 0 6px;font-size:19px">${esc(e.title)}</h3>
      <div class="gb">📅 ${fmt(e.meet_at)} 출발 (약 ${Math.round((e.course_sec || 420) / 60)}분)${e.course_name ? `<br>🥾 코스: ${esc(e.course_name)}` : ''}<br>⛰️ ${esc(mt.name)} ${esc(mt.peak)} ${mt.h.toLocaleString()}m · ${TIER[Math.max(mt.tier, e.course_tier || 1)]}<br>✨ ${esc(mt.feat)}<br>🌰 참가비 ${e.fee} → 정복 시 환급 + 보상 ${mt.reward}${mt.minParty > 1 ? `<br>👥 ${mt.minParty}명 이상 함께 올라야 정복돼요` : ''}${e.notes ? `<br>📝 ${esc(e.notes)}` : ''}</div>
      <div style="display:flex;gap:8px;margin:10px 0" id="act"></div>
      <div class="sub" style="margin:4px 0">참석 ${joined.length}/${e.capacity}명${waiting.length ? ` · 대기 ${waiting.length}명` : ''}</div>
    </div>`));
    const act = $('#act', b);
    const btn = (label, cls, fn) => { const x = h(`<button class="btn sm ${cls}">${label}</button>`); x.onclick = fn; act.appendChild(x); };
    if (mine?.status === 'joined' && ph.t > -300 && ph.t < (e.course_sec || 420) + 60 && !mine.finished) btn('🚌 탑승하기', 'green', async () => { s.close(); const cs = await loadCourses(); startHike(e, H.me(), { ...H, onAcorn: H.onAcorn }, cs.find(c => c.id === e.course_id)); });
    if (mine?.finished) act.appendChild(h('<span class="pill">✅ 완주</span>'));
    if (ph.t >= 0) { /* 출발 후엔 신청·취소 불가 */ }
    else if (!mine) {
      if (spectator && !guest) act.appendChild(h('<span class="pill">👀 구경 중 · 참석은 크루에 들어간 뒤에</span>'));
      else btn(joined.length < e.capacity ? `🙋 참석 신청 (🌰${e.fee})` : `⏳ 대기 신청 (🌰${e.fee})`, '', async () => { if (H.needAuth('산행에 참석 신청하려면 가입이 필요해요')) return; try { const st = await rpc('hh_event_join', { p_event: id }); toast(st === 'joined' ? '참석 신청 완료! 좌석을 골라주세요' : '대기 명단에 올렸어요'); H.refresh?.(); load(); } catch (er) { toast(er.message); } });
    }
    else btn('신청 취소', 'ghost', async () => { if (!confirm('참석을 취소할까요? 참가비는 돌려드리고 좌석은 비워둘게요')) return; try { await rpc('hh_event_cancel', { p_event: id }); toast('취소 완료 · 참가비를 돌려드렸어요'); H.refresh?.(); load(); } catch (er) { toast(er.message); } });
    btn('📅 캘린더', 'ghost', () => { const st = new Date(e.meet_at), en = new Date(st.getTime() + 10 * 60000); const f = d => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'; open(`https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(e.title)}&dates=${f(st)}/${f(en)}&details=${encodeURIComponent('하이크하우스 가상 산행 · ' + location.origin)}`, '_blank'); });
    btn('📣 공유', 'ghost', async () => { const text = `⛰️ ${e.title}\n🏔️ ${mt.name} ${mt.peak}\n📅 ${fmt(e.meet_at)} 출발\n👉 같이 가요: ${location.origin}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('공지 문구를 복사했어요'); } } catch {} });
    // 버스 좌석
    if (e.bus_seats > 0) {
      b.appendChild(h(`<div class="sub" style="margin:12px 0 6px">🚌 버스 좌석 ${mine?.status === 'joined' ? '— 빈 좌석을 톡 눌러 고르세요' : ''}</div>`));
      const bus = h(`<div style="background:#efe3d2;border-radius:18px 18px 10px 10px;padding:10px;display:grid;grid-template-columns:repeat(5,1fr);gap:5px"></div>`);
      bus.appendChild(h('<div style="grid-column:1/3;font-size:11px;text-align:center;padding:4px;background:#d8c7ae;border-radius:6px">🚪 출입문</div>')); bus.appendChild(h('<div></div>')); bus.appendChild(h('<div style="grid-column:4/6;font-size:11px;text-align:center;padding:4px;background:#d8c7ae;border-radius:6px">🧑‍✈️ 기사님</div>'));
      const seatOf = Object.fromEntries(joined.filter(j => j.seat).map(j => [j.seat, j]));
      const n = e.bus_seats, lastRow = n % 4 === 1 ? 5 : 0; let num = 1;
      while (num <= n) {
        const remain = n - num + 1; const cols = remain === 5 && lastRow ? [0, 1, 2, 3, 4] : [0, 1, 3, 4];
        for (let col = 0; col < 5; col++) {
          if (!cols.includes(col)) { bus.appendChild(h('<div></div>')); continue; }
          if (num > n) { bus.appendChild(h('<div></div>')); continue; }
          const j = seatOf[num], isMe = !guest && j?.user_id === me; const k = num;
          const el = h(`<button style="padding:6px 0;border-radius:8px;font-size:10px;line-height:1.2;background:${isMe ? '#E08A5B' : j ? '#b9a88f' : '#fff'};color:${isMe || j ? '#fff' : '#3a2e25'}">${k}<br>${j ? esc((nm[j.user_id] || '').slice(0, 4)) : ''}</button>`);
          el.onclick = async () => { if (j && !isMe) return toast(`${nm[j.user_id] || '회원'}님 좌석이에요`); if (spectator && !guest) return toast('참석 신청한 크루원만 좌석을 고를 수 있어요'); if (H.needAuth('버스 좌석을 고르려면 가입이 필요해요')) return; try { await rpc('hh_pick_seat', { p_event: id, p_seat: isMe ? null : k }); load(); } catch (er) { toast(er.message); load(); } };
          bus.appendChild(el); num++;
        }
      }
      b.appendChild(bus);
    }
    // 명단
        b.appendChild(h(`<div class="sub" style="margin:14px 0 4px">👥 참석자</div>`));
    const list = h('<div></div>');
    const rows = joined;
    rows.forEach((j, i) => { const r = h(`<div class="row" style="padding:7px 0"><div class="t"><b style="font-size:14px">${i + 1}. ${esc(spectator ? '참석자' : nm[j.user_id] || '회원')}</b></div><span style="font-size:12px;color:#8a7a6a">${j.seat ? j.seat + '번' : ''}</span>${j.finished ? '<span>✅</span>' : j.noshow ? '<span title="노쇼">🚫</span>' : ''}</div>`);
      list.appendChild(r); });
    waiting.forEach((j, i) => list.appendChild(h(`<div class="row" style="padding:7px 0;opacity:.6"><div class="t"><b style="font-size:14px">대기 ${i + 1}. ${esc(spectator ? '대기자' : nm[j.user_id] || '회원')}</b></div></div>`)));
    b.appendChild(list);
    if (mgr) {
      const tools = h(`<div style="display:flex;gap:8px;margin-top:12px"><button class="btn sm ghost" id="cl">${e.status === 'open' ? '모집 마감' : '모집 다시 열기'}</button></div>`);
      b.appendChild(tools);
      $('#cl', tools).onclick = async () => { await sb.from('hh_events').update({ status: e.status === 'open' ? 'closed' : 'open' }).eq('id', id); load(); };
    }
  };
  await load();
  if (spectator) return;
  rt = sb.channel('hh-ev-' + id).on('postgres_changes', { event: '*', schema: 'public', table: 'hh_event_joins', filter: `event_id=eq.${id}` }, () => { if (document.body.contains(s.el)) load(); else sb.removeChannel(rt); }).subscribe();
}
