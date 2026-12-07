# 하루 (haru)

할 일 · 루틴 · 일기 · 메모를 한 곳에서 정리하는 개인용 웹앱 (PWA).
React + Vite + Supabase. 이메일·비밀번호로 로그인하고, 데이터는 **Supabase(Postgres)에 계정별로 저장**돼 기기 간에 동기화된다. 사진만 아직 브라우저(IndexedDB)에 있다.
캐릭터 **퐁이**(동그란 방울)가 마스코트이고, 일러스트는 직접 그린 SVG(`src/Puff.jsx`)다.

> 처음 레이아웃·스타일 참고는 ZellyFish였지만, 지금은 **독립된 우리 앱**으로 간다.
> `예시/` 폴더는 그때 참고하려고 모아 둔 캡처 이미지다.

## 실행

```bash
npm install
npm run dev -- --port 5180   # http://localhost:5180
npm run build                # dist/ 생성 (배포용)
```

## 페이지

| 페이지 | 내용 |
|---|---|
| 📅 캘린더 | 월간/주간, 날짜 칸 안에 할 일·루틴 칩, 분류 필터, 오른쪽에 선택한 날의 할 일 패널. `15:00 병원`처럼 쓰면 시간 자동 분리 |
| ✅ 할 일 목록 | 밀린 일 / 오늘 / 다가오는 일 / 완료, 분류 필터, 사이드바 검색 |
| 🔁 루틴 | 묶음(욕실·주방 …)별 카드, 요일·시간 지정, 오늘 체크, 묶음 추가·삭제 |
| 📖 하루 일기 | 기분·에너지·수면, 메모, 하루 사진 1장, 주간 무드 트래커 |
| 💭 생각 메모 | 바닷속 거품. 두 번 누르면 터져서 사라지고 "정리함"에 쌓임 |
| 🚩 첫걸음 | 막막한 일을 작은 단계로 쪼개 오늘 할 일로 추가 (키워드 규칙 방식, AI 아님) |
| 📦 보관함 | "무엇 / 어디에 / 메모" 기록과 검색 |
| 🐚 조개 서랍 | 사소한 메모, 첫 줄이 제목, 고정·검색, Ctrl/⌘+Enter로 저장 |
| 🛒 장보기 | 분류별 목록, 체크하면 "산 기록"으로 이동, 다시 담기 |
| 🏆 달성 기록 | 이번 주 그래프, 퐁이 컬렉션(누적 1·10·30·60·100·150·200개), 많이 한 곳, 최근 한 일(되돌리기) |
| 설정 / 백업 | 저녁 모드, 알림 켜기, 백업 파일 저장·복원(사진 포함) |

화면: 900px 이상은 왼쪽 사이드바, 미만(폰)은 하단 탭 + "⋯ 더보기" 시트.

## 폴더 구조

```
src/
  App.jsx          사이드바·페이지 전환·설정/백업 모달
  store.js         데이터 저장소 (useStore) — Supabase에서 불러오고 0.8초 뒤 저장(upsert)
  supabase.js      Supabase 연결 (.env.local의 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY)
  gate.jsx         로그인 여부에 따라 Login / App 전환
  login.jsx        로그인·회원가입·"비밀번호를 잊으셨나요?" 화면
  newpassword.jsx  비밀번호 재설정 링크로 돌아왔을 때 새 비밀번호 입력 화면
  data.js          분류·기분·컬렉션 단계 상수, 완료 이력 계산
  photos.js        사진(IndexedDB) 저장/불러오기
  notify.js        알림 (앱이 열려 있을 때만 동작)
  Puff.jsx         마스코트 SVG
  ui.jsx           Hero, Modal 등 공용 부품
  pages/           페이지별 컴포넌트
public/            manifest, 서비스워커, 아이콘
tests/e2e.mjs      클릭 테스트 (아래 참고)
wrangler.jsonc     Cloudflare 배포 설정 (dist 폴더를 올림, SPA 처리)
.gitignore         .env*, node_modules, dist, 예시/ 는 GitHub에 올리지 않음
예시/               참고 캡처 이미지
```

데이터 모양: `todos, routines, groups, memos, diary, shop, vault, drawer, popped, settings`.
Supabase 테이블 `public.user_data(user_id uuid pk, data jsonb, updated_at)` 한 줄에 통째로 저장하고, RLS로 `auth.uid() = user_id`인 내 행만 읽고 쓴다.
(예전 `localStorage` 키 `haru:v1`은 서버에 행이 없을 때 처음 한 번 가져오는 용도로만 남아 있다.)

`.env.local`(git에 올리지 않음)에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`(publishable 키)를 넣는다. 비밀(secret) 키는 절대 프런트에 넣지 않는다.

## 진행 기록

1. **MVP** — 단순한 모바일 화면(오늘 / 월간 / 루틴 / 메모 / 일기). 하루 일기에 사진 1장 추가.
2. **디자인 맞추기** — 하늘·연보라·분홍 파스텔 그라데이션 + 유리 카드 + Pretendard.
3. **데스크톱 레이아웃** — 모바일처럼 좁던 화면을 사이드바 + 넓은 본문으로.
4. **참고 캡처 분석** (`예시/`) 후 레이아웃·스타일 재구성 — 사이드바, 페이지별 색 헤더, 캘린더 칩, 루틴 묶음.
5. **일러스트** — 해파리 대신 직접 그린 캐릭터 **퐁이**로 교체(7가지 장식 = 컬렉션).
6. **거품 메모 · 달성 기록/컬렉션 · 저녁 모드 · 백업/복원** 추가.
7. **첫걸음 · 보관함 · 조개 서랍 · 장보기** 추가.
8. **동작 확인** — 헤드리스 크롬으로 클릭 테스트 46항목 통과, JS 오류 없음, 모바일 가로 넘침 없음.
9. **로그인 + DB (Supabase, 직접 코딩)** — 모두 완료
   1. `src/supabase.js` 연결, `getSession()`으로 연결 확인
   2. 로그인 화면 `login.jsx` — 처음엔 메일 링크 방식, 비밀번호 방식으로 변경(`signInWithPassword` / `signUp`)
   3. `gate.jsx` — `getSession` + `onAuthStateChange`로 로그인 상태에 따라 화면 전환
   4. `store.js`를 Supabase 불러오기/저장으로 교체. `ready` 표시로 불러오기 전 빈 데이터가 서버를 덮어쓰지 않게 막음. 서버에 행이 없으면 예전 브라우저 기록으로 시작(= 기존 기록 가져오기)
   5. 두 브라우저(시크릿 창)에서 같은 계정으로 같은 데이터가 보이는 것 확인
   6. 설정 창에 로그아웃 버튼, 로그인 화면을 유리 카드 + 퐁이로 꾸미기
10. **배포(1차)** — `npm run build`의 `dist/`를 Cloudflare에 직접 업로드. 빌드에 `.env.local` 값이 들어간 것까지 확인.
11. **비밀번호 재설정** — 로그인 화면의 "비밀번호를 잊으셨나요?"(`resetPasswordForEmail`) → 메일 링크 → `gate.jsx`가 `PASSWORD_RECOVERY`를 받아 `newpassword.jsx` 표시 → `updateUser({ password })`. Supabase Site URL / Redirect URLs(`http://localhost:*/**`, 배포 주소 `/**`) 등록. localhost에서 확인.
12. **GitHub 자동 배포** — `.gitignore` 작성(`.env*` 제외 확인) → `git init` → GitHub 비공개 저장소 `haru` → Cloudflare가 저장소를 연결해 `git push`마다 자동 빌드·배포. 환경 변수 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`를 Cloudflare에 입력, `wrangler.jsonc` 추가, Supabase에 새 주소 등록. 배포 주소에서 로그인 확인.

### 배포 방법 (지금)
```bash
git add .
git commit -m "무엇을 고쳤는지"
git push        # 몇 분 뒤 자동 배포
```
Cloudflare 설정: Build command `npm run build`, Deploy command `npx wrangler deploy`, 환경 변수 2개(값은 `.env.local`에서 `=` 오른쪽만). 환경 변수를 바꾼 뒤에는 다시 배포해야 반영된다.

### 겪은 문제와 해결
- 가입 버튼이 아무 반응이 없음 → `e.preventDefault()`를 `e.LoginDefault()`로 오타. 요청이 안 나가서 Network·Users 모두 비어 있었음.
- `useRef is not defined` → `store.js`의 react import에 `useRef`가 빠짐.
- 배포 주소에서 `invalid_credentials`(400) → 계정은 있으나(회원가입 시 `user_already_exists`) 비밀번호를 정확히 몰라서. 시크릿 창에서도 안 되어 확인. 비밀번호 재설정 기능을 만들어 해결.
- `git push`에서 `Password authentication is not supported` → GitHub는 계정 비밀번호를 받지 않음. `brew install gh` + `gh auth login`(브라우저 로그인)으로 해결.
- `git push`에서 `rejected (fetch first)` → GitHub에서 저장소를 만들 때 생긴 README 기록(파일 없음)이 있었음. `git pull --rebase origin main` 후 push.
- Cloudflare 환경 변수 값에 `.env.local`이라는 파일 이름을 그대로 적음 → 파일 안의 `=` 오른쪽 값을 넣어야 함.
- Cloudflare가 Workers 방식 화면(`npx wrangler deploy`)이라 `wrangler.jsonc`가 필요했음.
- Windows/Mac 한글 입력 상태 주의: 영어 상태로 입력된 한글이 비밀번호로 들어갈 수 있음.

## 앞으로 할 일 (순서)

1. **사진을 Supabase Storage로 이전** ← *다음* — 지금 사진은 기기별 IndexedDB라 다른 기기에서 안 보임.
2. **DB B 단계 (잘 되면):** `todos, routines, memos, diary …` 테이블로 쪼개기. 충돌에 강해짐. 항목마다 `id`는 이미 있고, 변경 시각 `updatedAt`을 추가하면 좋음.
3. **알림 (앱이 닫혀 있어도 받기)** — 웹 푸시. 푸시 구독을 DB에 저장하고, Supabase에서 정해진 시각에 푸시를 보냄. 아이폰은 홈 화면에 추가한 앱에서만 동작(iOS 16.4+).
4. **(선택)** 첫걸음을 Claude API로 진짜 쪼개기, 기기 간 실시간 동기화, 앱스토어 앱(Capacitor).
5. 다른 사람에게 공개하기 전: Supabase **Confirm email** 켜기, DB 비밀번호 재설정 확인.

## 알려진 한계

- 할 일·루틴 등 텍스트 데이터는 계정에 저장되지만, **일기 사진은 아직 기기별(IndexedDB)** 이다. 백업 파일을 가끔 저장할 것.
- 저장은 변경 0.8초 뒤에 일어나서, 그 안에 탭을 닫으면 마지막 변경이 빠질 수 있다.
- 두 기기를 동시에 열어 두면 나중에 저장한 쪽이 이긴다(마지막이 승리).
- 같은 브라우저에서 다른 계정이 처음 로그인하면 예전 `haru:v1` 기록이 그 계정에 들어갈 수 있다.
- Supabase **Confirm email**은 개발 편의상 꺼 둠. 다른 사람에게 공개하기 전에 켤 것.
- 알림은 앱이 열려 있을 때만 온다.
- `보관함`에는 비밀번호 같은 민감한 정보를 적지 않는다.

## 테스트

`tests/e2e.mjs`는 `puppeteer-core` + 설치된 크롬으로 실제 클릭 흐름을 확인한다.

```bash
npm i -D puppeteer-core
npm run dev -- --port 5180   # 다른 터미널에서
node tests/e2e.mjs           # PASS/FAIL 목록 출력
```

(스크립트 안의 크롬 경로는 맥 기준이다. 실행하면 `localStorage`를 비우므로 개발용 브라우저 프로필에서만 쓸 것.)
