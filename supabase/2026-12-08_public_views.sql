-- 하이크하우스 · 공개 산행 뷰 (2026-12-08 적용)
-- 대상 프로젝트: Supabase `hoqbklxewyziancqpdwv` (blogo-prod, blogo·다시봄과 공용)
--
-- 왜 필요한가:
--   기존 RLS `hh_events_read` 정책은 `to authenticated` + `hh_is_member(crew_id)` 뿐이라,
--   가입은 했지만 아직 어느 크루에도 들어가지 않은 회원은 다른 크루의 공개 산행을
--   한 건도 볼 수 없었다. (손님 `anon`에게는 `hh_events_read_anon`이 있어 전부 보임)
--   그렇다고 `hh_event_joins`까지 authenticated에게 열면 다른 크루 참석자의 user_id가
--   노출되므로, 손님이 보는 컬럼과 같은 컬럼만 담은 뷰를 만들어
--   anon·authenticated 모두에게 SELECT만 허용한다.
--
-- 앱 코드 대응: src/events.js 의 spectatorMode() (손님 또는 크루 없는 회원) 경로가
--   `hh_public_events` / `hh_public_event_joins` 를 읽는다. 크루 회원은 기존 테이블 그대로.

create or replace view public.hh_public_events with (security_invoker = false) as
select id, crew_id, title, mountain, meet_at, fee, capacity, bus_seats, status,
       mountain_id, course_id, course_tier, course_sec, course_name
from public.hh_events
where status <> 'cancelled' and meet_at > now() - interval '1 day';

-- 참석 여부·좌석 현황만 (user_id 없음)
create or replace view public.hh_public_event_joins with (security_invoker = false) as
select j.event_id, j.status, j.seat
from public.hh_event_joins j
join public.hh_events e on e.id = j.event_id
where j.status <> 'cancelled' and e.status <> 'cancelled' and e.meet_at > now() - interval '1 day';

-- 읽기만 허용 (뷰는 만들면 기본적으로 쓰기 권한이 붙을 수 있어 명시적으로 회수)
revoke all on public.hh_public_events from anon, authenticated;
revoke all on public.hh_public_event_joins from anon, authenticated;
grant select on public.hh_public_events to anon, authenticated;
grant select on public.hh_public_event_joins to anon, authenticated;

-- 검증 예시 (트랜잭션 안에서 롤백)
--   begin;
--   set local role anon;  select count(*) from hh_public_events;            -- 공개 산행 보임
--   reset role;
--   select set_config('request.jwt.claims', '{"sub":"<크루 없는 회원 uuid>","role":"authenticated"}', true);
--   set local role authenticated;
--   select count(*) from hh_public_events;       -- 손님과 동일하게 보임
--   select count(*) from hh_events;              -- 0 (기존 RLS 유지: 크루 회원만)
--   select count(*) from hh_event_joins;         -- 0 (다른 크루 참석자 user_id 노출 없음)
--   rollback;
