# 하루 (haru)

할 일 · 루틴 · 일기 · 메모를 한 곳에서 정리하는 개인용 웹앱 (PWA).
React + Vite + Supabase. 마스코트는 직접 그린 캐릭터 **퐁이**(`src/Puff.jsx`).

- 이메일·비밀번호로 로그인하고, 데이터는 Supabase(Postgres)에 **계정별로 저장**돼 기기 간에 동기화된다.
- 일기 사진은 Supabase Storage(비공개 버킷)에 저장되고 기기 안(IndexedDB)에 캐시된다.
- Claude·ChatGPT 같은 AI 앱에서 MCP 서버를 통해 할 일을 조회·추가·수정할 수 있다 ([mcp/README.md](mcp/README.md)).
- main에 합치면 Cloudflare가 앱을 자동으로 빌드·배포한다.

## 구조

```
브라우저(PWA) ──────────────► Supabase (Auth · Postgres+RLS · Storage)
AI 앱 ──OAuth──► MCP Worker ──RPC(할 일·루틴만)──► Supabase
```

## 실행

```bash
npm install
npm run dev -- --port 5180   # http://localhost:5180
npm run build                # dist/ 생성 (배포용)
```

프로젝트 루트에 `.env.local`을 만들어 아래 두 값을 넣는다 (git에 올리지 않는다).

```
VITE_SUPABASE_URL=프로젝트 주소
VITE_SUPABASE_ANON_KEY=publishable 키
```

- 비밀(secret / service_role) 키와 DB 비밀번호는 코드와 문서 어디에도 적지 않는다.
- `.env.local`을 고친 뒤에는 개발 서버를 껐다 켠다.

## 페이지

| 페이지 | 내용 |
|---|---|
| 📅 캘린더 | 월간/주간, 날짜 칸 안에 할 일·루틴 칩, 분류 필터, 선택한 날의 할 일 패널. `15:00 병원`처럼 쓰면 시간 자동 분리 |
| ✅ 할 일 목록 | 밀린 일 / 오늘 / 다가오는 일 / 완료, 분류 필터, 사이드바 검색 |
| 🔁 루틴 | 묶음(욕실·주방 …)별 카드, 요일·시간 지정, 오늘 체크 |
| 📖 하루 일기 | 기분·에너지·수면, 메모, 하루 사진 1장, 주간 무드 트래커 |
| 💭 거품 메모 | 바닷속 거품. 두 번 누르면 터져서 "정리함"에 쌓임 |
| 🚩 한 걸음 | 막막한 일을 작은 단계로 쪼개 오늘 할 일로 추가 (키워드 규칙 방식) |
| 📦 보관함 | "무엇 / 어디에 / 메모" 기록과 검색 |
| 🐚 조개 서랍 | 사소한 메모, 첫 줄이 제목, 고정·검색 |
| 💰 가계부 | 지출·수입 기록, 월별 합계, 분류별 막대 |
| 🏆 달성 기록 | 이번 주 그래프, 퐁이 컬렉션, 많이 한 곳, 최근 한 일 |
| 설정 / 백업 | 저녁 모드, 알림, 로그아웃, 백업 파일 저장·복원(사진 포함) |

화면: 900px 이상은 왼쪽 사이드바, 미만(폰)은 하단 탭 + "⋯ 더보기".

## 폴더 구조

```
src/
  App.jsx          사이드바·페이지 전환·설정/백업 모달
  gate.jsx         로그인 여부에 따라 Login / NewPassword / App 전환
  login.jsx        로그인·회원가입·비밀번호 찾기
  newpassword.jsx  재설정 링크로 돌아왔을 때 새 비밀번호 입력
  store.js         데이터 저장소 (useStore): Supabase 불러오기, 0.8초 뒤 저장
  supabase.js      Supabase 연결
  photos.js        사진 저장/불러오기 (Storage + 기기 캐시)
  data.js          분류·기분·컬렉션 상수
  notify.js        앱 안 알림 (푸시를 켜지 않은 기기, 앱이 열려 있을 때만)
  push.js          웹 푸시 구독 켜기/끄기
  pages/           페이지별 컴포넌트
public/            manifest, 서비스워커, 아이콘
supabase/          push_subs.sql, Edge Function send-reminders (매 분 호출)
tests/e2e.mjs      클릭 테스트
mcp/               AI 앱 연동용 MCP 서버 (별도 Cloudflare Worker)
.github/workflows/ 자동 테스트 (GitHub Actions)
wrangler.jsonc     Cloudflare 배포 설정
```

## 데이터와 보안

- 테이블 `public.user_data(user_id uuid pk, data jsonb, updated_at)`에 사용자당 한 줄로 저장한다.
- RLS(행 수준 보안)로 `auth.uid() = user_id`인 **내 행만** 읽고 쓴다.
- 사진은 비공개 버킷 `photos`의 `사용자id/날짜.jpg`에 두고, 경로의 첫 폴더가 내 id일 때만 접근을 허용한다.
- AI 앱의 OAuth 토큰(`client_id`가 있는 토큰)은 제한(restrictive) 정책으로 테이블과 Storage 직접 접근을 막는다 ([SQL](supabase/block_oauth_clients.sql)).
- MCP 서버는 내 계정의 토큰만 받고, 할 일과 루틴만 다루며 삭제 도구가 없다.
- 새 가입은 현재 닫아 두었다.

## 배포

```bash
git add .
git commit -m "무엇을 고쳤는지"
git push        # 몇 분 뒤 자동 배포
```

Cloudflare 설정: Build command `npm run build`, Deploy command `npx wrangler deploy`, 환경 변수 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. 환경 변수를 바꾼 뒤에는 다시 배포해야 반영된다.
**push 전에 `localhost`에서 화면이 뜨는지 확인한다.** 빌드는 `import` 누락 같은 실행 시 오류를 잡지 못한다.

## 테스트

인증·MCP·병합 로직 테스트는 PR과 main push마다 GitHub Actions에서 자동 실행된다.

```bash
node --test mcp/test.mjs tests/merge.test.mjs
```

`tests/e2e.mjs`는 `puppeteer-core` + 설치된 크롬으로 클릭 흐름을 확인한다.

```bash
npm i -D puppeteer-core
npm run dev -- --port 5180   # 다른 터미널에서
node tests/e2e.mjs           # PASS/FAIL 목록 출력
```

로그인 도입 전에 만든 테스트라 `localStorage`를 비우는 방식이다. 개발용 브라우저 프로필에서만 쓴다.

## 할 일과 기록

- 앞으로 할 일, 알려진 한계는 **GitHub Issues**에서 관리한다.
- 진행 기록, 겪은 문제와 해결, 작업 상세는 노션 페이지 "하루 (haru) — 진행 기록과 앞으로 할 일"에 있다.
