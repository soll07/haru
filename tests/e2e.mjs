import puppeteer from 'puppeteer-core'
const URL = 'http://localhost:5180/'
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new' })
const page = await browser.newPage()
await page.setViewport({ width: 1400, height: 900 })
const errors = []
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
const res = []
const ok = (name, cond, extra = '') => { res.push([cond ? 'PASS' : 'FAIL', name, cond ? '' : extra]); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const data = () => page.evaluate(() => JSON.parse(localStorage.getItem('haru:v1')))
const clickText = async (sel, text) => { const hs = await page.$$(sel); for (const h of hs) { const t = await h.evaluate((e) => e.textContent); if (t.includes(text)) { await h.click(); return true } } throw new Error(`no ${sel} with "${text}"`) }
const nav = (n) => clickText('.side nav button', n)
const type = async (ph, v) => { const el = await page.$(`[placeholder*="${ph}"]`); if (!el) throw new Error('no input ' + ph); await el.evaluate((e) => e.select()); await el.type(v) }
const step = async (name, fn) => { try { await fn() } catch (e) { ok(name, false, e.message) } }

await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await sleep(400)

await step('사이드바: 웹에서 ⋯더보기 버튼 숨김', async () => { ok('웹에서 ⋯더보기 숨김', await page.$eval('.sheetbtn', (e) => getComputedStyle(e).display === 'none')) })

await step('캘린더: 할 일 추가(시간 파싱)', async () => {
  await type('할 일 추가하기', '15:00 병원'); await page.keyboard.press('Enter'); await sleep(200)
  const d = await data(); const t = d.todos.find((x) => x.title === '병원')
  ok('캘린더 패널에서 "15:00 병원" → 제목/시간 분리', !!t && t.time === '15:00', JSON.stringify(d.todos))
  await page.click('.plist input[type=checkbox]'); await sleep(150)
  ok('캘린더 패널 체크 → done', (await data()).todos[0].done === true)
  ok('상단 요약 진행률 반영', (await page.$eval('.ring b', (e) => e.textContent)) === '1/1')
})
await step('캘린더: 주간 보기/분류 필터/날짜 선택', async () => {
  await clickText('.seg button', '주간'); await sleep(100)
  ok('주간 보기 7칸', (await page.$$eval('.cgrid .day', (e) => e.length)) === 7)
  await clickText('.seg button', '월간'); await clickText('.catbar button', '건강'); await sleep(100)
  ok('분류 필터 후 칩 사라짐', (await page.$$eval('.cgrid .tchip', (e) => e.length)) === 0)
  await clickText('.catbar button', '전체')
})
await step('할 일 목록: 추가/완료/삭제/검색', async () => {
  await nav('할 일 목록'); await type('새 할 일 이름', '이력서 작성'); await page.keyboard.press('Enter'); await sleep(200)
  ok('할 일 추가됨', (await data()).todos.some((t) => t.title === '이력서 작성'))
  await type('할 일 검색', '이력서'); await sleep(150)
  ok('검색 필터 (이력서만 보임)', (await page.$$eval('.trow', (e) => e.length)) === 1)
  await page.$eval('.trow input[type=checkbox]', (e) => e.click()); await sleep(150)
  ok('체크 → 완료 처리', (await data()).todos.find((t) => t.title === '이력서 작성').done)
  const el = await page.$('.search input'); await el.evaluate((e) => e.select()); await page.keyboard.press('Backspace')
  await clickText('.gh', '완료'); await sleep(100)
  await page.$$eval('.trow', (rows) => rows.find((r) => r.textContent.includes('이력서 작성')).querySelector('.x').click()); await sleep(150)
  ok('삭제됨', !(await data()).todos.some((t) => t.title === '이력서 작성'))
})
await step('루틴: 묶음 열기/추가/체크/묶음 생성·삭제', async () => {
  await nav('루틴'); await clickText('.ghead', '욕실'); await type('루틴 이름', '세면대 닦기'); await clickText('.radd .primary', '추가'); await sleep(200)
  ok('루틴 추가', (await data()).routines.some((r) => r.title === '세면대 닦기' && r.group === 'g0'))
  await page.$eval('.rlist input[type=checkbox]', (e) => e.click()); await sleep(150)
  ok('루틴 체크 → 오늘 로그', Object.keys((await data()).routines[0].log).length === 1)
  await type('새 묶음 만들기', '베란다'); await page.keyboard.press('Enter'); await sleep(200)
  ok('새 묶음 생성', (await data()).groups.some((g) => g.name === '베란다'))
})
await step('일기: 기분/에너지/수면/메모/사진', async () => {
  await nav('하루 일기'); await clickText('.faces button', '괜찮아요'); await clickText('.faces button', '좋음'); await sleep(100)
  await page.type('.sleep input', '7'); await page.type('.card textarea', '차분한 하루'); await sleep(200)
  const e = Object.values((await data()).diary)[0]
  ok('일기 기분/에너지/수면/메모 저장', e && e.mood === 3 && e.energy === 3 && e.sleep === '7' && e.text === '차분한 하루', JSON.stringify(e))
  const inp = await page.$('input[type=file]'); await inp.uploadFile('/Users/dasol/python/haru/예시/할일목록.png')
  await page.waitForSelector('.photo img', { timeout: 5000 }); ok('사진 업로드 → 미리보기', true)
  await page.reload(); await nav('하루 일기'); await page.waitForSelector('.photo img', { timeout: 5000 }); ok('새로고침 후 사진 유지(IndexedDB)', true)
})
await step('생각 메모: 던지기/두 번 눌러 터뜨리기', async () => {
  await nav('생각 메모'); await type('떠오른 걸', '포트폴리오 다듬기'); await page.keyboard.press('Enter'); await sleep(200)
  ok('메모 추가', (await data()).memos.length === 1)
  const b = await page.$('.bubble'); await b.click(); await b.click(); await sleep(900)
  const d = await data(); ok('두 번 클릭 → 삭제 & 정리함 +1', d.memos.length === 0 && d.popped === 1, JSON.stringify({ m: d.memos.length, p: d.popped }))
})
await step('첫걸음: 쪼개기 → 오늘 할 일 추가', async () => {
  await nav('더보기').catch(() => {}); await nav('첫걸음'); const before = (await data()).todos.length
  await type('방 정리', '방 정리'); await page.keyboard.press('Enter'); await sleep(200)
  ok('규칙 단계 5개 생성', (await page.$$eval('.steps li', (e) => e.length)) === 5)
  await page.$eval('.steps li input', (e) => e.click()); await clickText('.steps .primary', '오늘 할 일로 추가'); await sleep(200)
  ok('체크 해제 1개 제외하고 4개 추가', (await data()).todos.length - before === 4, String((await data()).todos.length - before))
})
await step('보관함', async () => {
  await nav('보관함'); await type('무엇', '여권'); await type('어디에', '안방 서랍'); await page.keyboard.press('Enter'); await sleep(200)
  ok('보관함 추가', (await data()).vault.length === 1)
  await type('검색 (예', '없는것'); await sleep(100); ok('검색 필터(결과 없음)', (await page.$$('.vlist li')).length === 0)
  const el = await page.$('.hero-search'); await el.evaluate((e) => e.select()); await page.keyboard.press('Backspace'); await sleep(100)
  await page.$eval('.vlist .x', (e) => e.click()); await sleep(100); ok('보관함 삭제', (await data()).vault.length === 0)
})
await step('조개 서랍: 넣기/고정/삭제', async () => {
  await nav('조개 서랍'); await page.type('.card textarea', '와이파이\n공유기 뒷면'); await page.keyboard.down('Control'); await page.keyboard.press('Enter'); await page.keyboard.up('Control'); await sleep(200)
  ok('Ctrl+Enter로 넣기', (await data()).drawer.length === 1)
  await page.$eval('.note-head .x', (e) => e.click()); await sleep(100); ok('고정 토글', (await data()).drawer[0].pinned === true)
  await page.$$eval('.note-head .x', (e) => e[1].click()); await sleep(100); ok('서랍 삭제', (await data()).drawer.length === 0)
})
await step('장보기: 담기/구매/산 기록/다시 담기', async () => {
  await nav('장보기'); await type('살 것', '고양이 모래'); await page.keyboard.press('Enter'); await sleep(200)
  ok('장보기 담기', (await data()).shop.length === 1)
  await page.$eval('.trow input[type=checkbox]', (e) => e.click()); await sleep(150); ok('체크 → 산 기록', (await data()).shop[0].bought === true)
  await clickText('.pillbtn', '산 기록'); await sleep(100); await clickText('.soft.sm', '다시 담기'); await sleep(150); ok('다시 담기', (await data()).shop[0].bought === false)
})
await step('달성 기록', async () => { await nav('달성 기록'); ok('페이지 렌더(컬렉션 7칸)', (await page.$$eval('.coll > div', (e) => e.length)) === 7) })
await step('설정: 저녁 모드 / 백업 모달', async () => {
  await clickText('.side-foot button', '설정'); await sleep(200); await page.$eval('.modal .sw input', (e) => e.click()); await sleep(150)
  ok('저녁 모드 data-theme=dark', (await page.$eval('html', (e) => e.dataset.theme)) === 'dark')
  await page.mouse.click(5, 5); await sleep(150)
  await clickText('.side-foot button', '백업'); ok('백업 모달 열림', !!(await page.$('.modal')))
})
await step('새로고침 후 데이터 유지', async () => { await page.reload(); await sleep(300); const d = await data(); ok('새로고침 후 todos/routines 유지 + 다크 유지', d.todos.length > 0 && d.routines.length === 1 && d.settings.dark === true) })

// 모바일
const m = await browser.newPage(); await m.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); m.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message))
await m.goto(URL); await sleep(500)
await step('모바일', async () => {
  ok('모바일: ⋯더보기 탭 보임', await m.$eval('.sheetbtn', (e) => getComputedStyle(e).display !== 'none'))
  for (const p of ['#cal', '#todo', '#routine', '#diary', '#memo', '#first', '#vault', '#drawer', '#shop', '#stats']) {
    await m.goto(URL + p); await m.reload(); await sleep(250)
    const ov = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    ok(`모바일 ${p} 가로 넘침 없음`, ov <= 1, `overflow ${ov}px`)
  }
  await m.goto(URL + '#cal'); await m.reload(); await sleep(250)
  await m.tap('.sheetbtn'); await sleep(150); ok('모바일: 더보기 시트 6개 항목', (await m.$$eval('.sheet button', (e) => e.length)) === 6)
  await m.tap('.sheet button:nth-child(5)'); await sleep(200); ok('모바일: 시트에서 장보기 이동', (await m.$eval('.hero h2', (e) => e.textContent)) === '장보기')
})

console.log(res.map((r) => r.join(' | ')).join('\n'))
console.log('\nJS 오류:', errors.length ? errors.join('\n') : '없음')
await browser.close()
