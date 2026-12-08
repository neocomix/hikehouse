# 하이크하우스 (HikeHouse)

산악회·등산 크루를 위한 모바일 2D 힐링 산장. 100대 명산 스탬프북(코스 607개), 다 같이 떠나는 가상 산행, 오두막·크루하우스 꾸미기, 자연 소리·불멍.
가입 없이 **구경 모드**로 모든 화면을 볼 수 있고, 신청·구매·꾸미기 같은 행동만 가입이 필요해요.

- 주소: https://hike.aurcean.com · 만든 곳: [오르션 AURCEAN](https://aurcean.com)
- 기술: Vite + 바닐라 JS(Canvas 2D) + Supabase(`hh_` 테이블)

## 로컬 개발
```bash
npm ci
npm run dev        # http://localhost:5173
npm run build      # dist/ 생성
npm run preview    # 빌드 결과 확인
```
Node 20.19 이상(권장 22). `.env` 필요 없음 — `src/supa.js`의 키는 공개용(publishable) 키예요.

## 배포
Cloudflare Pages 정적 사이트. 설정과 Supabase 대시보드에서 할 일은 [DEPLOY_CLOUDFLARE.md](DEPLOY_CLOUDFLARE.md) 참고.

## 폴더
- `src/` 앱 코드 · `public/` 정적 파일(`courses.json`, `og.png`, `_headers`)
- `tools/` 코스 데이터 변환(`parse.py`, `build.py`), OG 이미지 생성(`og.py`)
- `PLAN.md` 기획·진행 기록
