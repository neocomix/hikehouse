# 하이크하우스 배포 안내 (Cloudflare Pages · hike.aurcean.com)

## 목차
1. 한눈에 보기
2. Cloudflare Pages 프로젝트 만들기
3. 사용자 지정 도메인 hike.aurcean.com 연결
4. Supabase 대시보드에서 할 일 (인증 주소)
5. 인증 메일 템플릿 (공용 — 중립 문구 제안)
6. 캐시·보안 헤더 (`public/_headers`)
7. 배포 후 확인 체크리스트
8. 문제 해결

---

## 1. 한눈에 보기
| 항목 | 값 |
|---|---|
| 저장소 | GitHub `neocomix/hikehouse` (이름 변경 전: `neocomix/sierra`), 브랜치 `main` |
| 호스팅 | Cloudflare Pages (정적 사이트, 서버 코드 없음) |
| 빌드 명령 | `npm run build` |
| 출력 폴더 | `dist` |
| Node 버전 | 22 (`.node-version` 파일로 지정됨) |
| 도메인 | `hike.aurcean.com` |
| 백엔드 | Supabase 프로젝트 `hoqbklxewyziancqpdwv` (blogo·다시봄과 **공용**) |
| 환경 변수 | 없음 (Supabase 공개 키는 `src/supa.js`에 포함 — 공개해도 되는 키) |

SPA 라우팅이 없는 단일 `index.html` 앱이라 `_redirects`는 필요 없어요. (초대 링크는 `/?invite=코드` 형태)

## 2. Cloudflare Pages 프로젝트 만들기
1. Cloudflare 대시보드 → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. GitHub 연결 후 저장소 `neocomix/hikehouse` 선택 (저장소 이름을 바꾼 뒤라면 새 이름으로 보임. 이미 연결해 뒀다면 이름 변경 후 다시 선택)
3. **Set up builds and deployments**
   - Project name: `hikehouse` (기본 주소가 `hikehouse.pages.dev`가 됨)
   - Production branch: `main`
   - Framework preset: **None** (또는 Vite — 어느 쪽이든 아래 값으로 덮어쓰기)
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: 비워 두기 (`/`)
   - Environment variables: 없음. 필요하면 `NODE_VERSION` = `22` 추가 (`.node-version`이 있어 보통 불필요)
4. **Save and Deploy** → 1분 안쪽으로 빌드 완료 → `https://hikehouse.pages.dev` 확인
5. 이후 `main`에 푸시하면 자동 배포, 다른 브랜치는 미리보기 주소로 배포돼요.

## 3. 사용자 지정 도메인 hike.aurcean.com 연결
1. Pages 프로젝트 → **Custom domains** → **Set up a custom domain** → `hike.aurcean.com` 입력
2. `aurcean.com` DNS가 같은 Cloudflare 계정에 있으면 CNAME(`hike` → `hikehouse.pages.dev`)이 자동으로 만들어져요.
   - 다른 곳(가비아 등)에서 DNS를 관리한다면 거기에서 **CNAME `hike` → `hikehouse.pages.dev`** 를 직접 추가
3. 인증서 발급까지 몇 분 기다린 뒤 `https://hike.aurcean.com` 접속 확인
4. (선택) `hikehouse.pages.dev` 접속을 막고 싶으면 Bulk Redirect로 `hike.aurcean.com`으로 보내기

## 4. Supabase 대시보드에서 할 일 (인증 주소)
Supabase 대시보드 → 프로젝트 `hoqbklxewyziancqpdwv` → **Authentication** → **URL Configuration**

> ✅ 2026-12-08 등록 완료 — Redirect URLs 4개(`https://blogo.kr/**`, `https://blogo.kr/auth/callback`, `https://hike.aurcean.com/**`, `https://hikehouse.pages.dev/**`), Site URL은 `https://blogo.kr` 그대로.

- **Site URL: 절대 바꾸지 마세요.** blogo·다시봄과 같이 쓰는 값이에요.
- **Redirect URLs** 에 아래를 **추가**만 하세요 (기존 항목은 그대로):
  - `https://hike.aurcean.com/**`
  - (선택, 미리보기 테스트용) `https://hikehouse.pages.dev/**`
- 저장

왜 필요하나요? 앱은 가입·인증 메일 재발송·비밀번호 재설정 때 `emailRedirectTo`/`redirectTo`를 **현재 접속 주소(`window.location.origin`)** 로 보내요. 이 주소가 Redirect URLs 허용 목록에 없으면 Supabase가 Site URL(blogo 쪽)로 돌려보내서, 인증 링크를 누른 사람이 하이크하우스가 아닌 다른 서비스로 가게 돼요.

### 4-1. 공개 산행 뷰 (2026-12-08 적용 완료)
가입했지만 아직 크루에 들어가지 않은 회원에게도 공개 산행이 보이도록 `hh_public_events`·`hh_public_event_joins` 뷰를 만들었어요. SQL은 [supabase/2026-12-08_public_views.sql](supabase/2026-12-08_public_views.sql) (다른 Supabase 프로젝트로 옮길 때 그대로 실행하면 됩니다).

## 5. 인증 메일 템플릿 (공용 — 중립 문구 제안)
**Authentication → Emails → Templates** 의 메일은 blogo·다시봄·하이크하우스가 **함께 씁니다**. 특정 서비스 이름을 넣으면 다른 서비스 가입자가 헷갈리니 아래처럼 중립 문구를 권장해요. (이번 작업에서는 바꾸지 않았어요 — 필요하면 태하님이 직접 반영)

**Confirm signup**
- 제목: `[오르션] 이메일 주소를 확인해 주세요`
- 본문:
```html
<h2>이메일 주소 확인</h2>
<p>안녕하세요. 오르션 서비스에 가입해 주셔서 고맙습니다.</p>
<p>아래 버튼을 누르면 가입하신 서비스로 돌아가 바로 이용하실 수 있어요.</p>
<p><a href="{{ .ConfirmationURL }}">이메일 확인하고 시작하기</a></p>
<p style="color:#888;font-size:13px">본인이 가입하지 않았다면 이 메일은 무시하셔도 됩니다.</p>
```

**Reset password**
- 제목: `[오르션] 비밀번호 재설정 안내`
- 본문:
```html
<h2>비밀번호 재설정</h2>
<p>아래 버튼을 눌러 새 비밀번호를 정해 주세요.</p>
<p><a href="{{ .ConfirmationURL }}">비밀번호 다시 정하기</a></p>
<p style="color:#888;font-size:13px">요청하지 않았다면 이 메일은 무시하셔도 됩니다.</p>
```
`{{ .ConfirmationURL }}` 은 앱이 보낸 주소(하이크하우스라면 hike.aurcean.com)로 돌아가도록 Supabase가 자동으로 만들어 줘요.

## 6. 캐시·보안 헤더 (`public/_headers`)
빌드하면 `dist/_headers`로 복사되고 Cloudflare Pages가 자동 적용해요.
| 경로 | 헤더 |
|---|---|
| 전체 | `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN` |
| `/assets/*` | `Cache-Control: public, max-age=31536000, immutable` (파일명에 해시가 붙어 안전) |
| `/`, `/index.html` | `Cache-Control: no-cache` (새 배포가 바로 반영) |
| `/courses.json` | `Cache-Control: public, max-age=3600` |

## 7. 배포 후 확인 체크리스트
- [ ] `https://hike.aurcean.com` 접속 → 가입 없이 라운지가 뜨고 "구경 중" 안내가 나옴
- [ ] 명산100 → 산 선택 → 코스 목록이 보임
- [ ] 산행·매점·크루·설정이 열리고, 신청/구매 버튼을 누르면 가입 안내가 뜸
- [ ] 설정 맨 아래 "오르션 AURCEAN" 링크가 aurcean.com으로 감
- [ ] 새 이메일로 가입 → 인증 메일 링크를 누르면 **hike.aurcean.com** 으로 돌아옴 (blogo로 가면 4번 Redirect URLs 확인)
- [ ] 카카오톡/슬랙에 주소를 붙였을 때 미리보기 이미지(og.png)가 나옴
- [ ] 개발자도구 → Network에서 `/assets/*.js` 응답에 `immutable` 헤더 확인

## 8. 문제 해결
- **빌드 실패 (Node 버전)**: Vite 8은 Node 20.19+ 필요 → 환경 변수 `NODE_VERSION=22`
- **인증 링크가 blogo로 감**: Redirect URLs에 `https://hike.aurcean.com/**` 누락
- **손님 화면에서 매점/산행 목록이 비어 보임**: Supabase `hh_` 테이블의 anon 읽기 정책 확인 (마이그레이션 `hh_guest_browse_anon_read`)
- **OG 미리보기가 옛날 그림**: 카카오 공유 디버거에서 캐시 초기화
