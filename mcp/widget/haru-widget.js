// 하루 위젯 (Scriptable). 토큰은 코드에 없고 폰의 Keychain에 저장돼요.
// 처음 한 번: 클립보드에 위젯 토큰을 복사한 뒤 앱에서 이 스크립트를 실행하면 저장해요.
const BASE = 'https://haru-mcp.tksemf075.workers.dev/widget'
const KEY = 'haru_widget_token'

if (!config.runsInWidget && !Keychain.contains(KEY)) {
  const t = (Pasteboard.paste() || '').trim()
  const a = new Alert()
  if (/^[0-9a-f]{64}$/.test(t)) { Keychain.set(KEY, t); Pasteboard.copyString(''); a.title = '저장했어요'; a.message = '토큰을 저장하고 클립보드를 비웠어요. 다시 실행하면 미리보기가 나와요.' }
  else { a.title = '토큰이 없어요'; a.message = '위젯 토큰(64자리)을 복사한 뒤 다시 실행해 주세요.' }
  a.addAction('확인'); await a.present(); Script.complete(); return
}

const C = { bg: new Color('#eef4ff'), ink: new Color('#1d2b4f'), mute: new Color('#6b7a99'), blue: new Color('#4a8fd4'), green: new Color('#3aa57a'), red: new Color('#d0506f') }
let d, err
try {
  const r = new Request(BASE + '?month=' + new Date().toISOString().slice(0, 7))
  r.headers = { Authorization: 'Bearer ' + Keychain.get(KEY) }
  r.timeoutInterval = 15
  d = await r.loadJSON()
  if (!d || !d.today) throw new Error('응답 오류')
} catch (e) { err = String(e.message || e) }

const w = new ListWidget()
w.backgroundColor = C.bg
w.url = 'https://haru.tksemf075.workers.dev'
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)
const small = config.widgetFamily === 'small'
w.setPadding(10, 12, 8, 12)
const txt = (st, s, size, color, bold) => { const t = st.addText(String(s)); t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size); t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = 0.7; return t }

if (err) { txt(w, '하루', 14, C.ink, true); txt(w, '불러오지 못했어요', 11, C.red); txt(w, err.slice(0, 40), 9, C.mute) }
else {
  const [y, m] = d.month.split('-').map(Number)
  const top = w.addStack(); top.centerAlignContent()
  txt(top, `${m}월 `, 20, C.ink, true)
  txt(top, `할 일 ${d.today.openCount}`, 14, C.blue, true)
  if (d.overdue) txt(top, `  밀림 ${d.overdue}`, 14, C.red, true)
  w.addSpacer(4)
  const body = w.addStack(); body.layoutHorizontally()

  if (!small) { // 미니 달력: 레이아웃에 눌리지 않게 그림으로 그려요
    const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), last = new Date(Date.UTC(y, m, 0)).getUTCDate()
    const todayN = Number(d.date.slice(8)), sameMonth = d.date.startsWith(d.month)
    const rows = Math.ceil((first + last) / 7), CW = 48, CH = 42
    const ctx = new DrawContext(); ctx.size = new Size(CW * 7, CH * rows); ctx.opaque = false; ctx.respectScreenScale = true
    ctx.setTextAlignedCenter()
    for (let day = 1; day <= last; day++) {
      const idx = first + day - 1, col = idx % 7, row = Math.floor(idx / 7)
      const info = d.days[`${d.month}-${String(day).padStart(2, '0')}`]
      const isToday = sameMonth && day === todayN
      const rect = new Rect(col * CW, row * CH, CW, CH)
      if (isToday) { ctx.setFillColor(C.blue); const p = new Path(); p.addRoundedRect(new Rect(col * CW + 3, row * CH + 4, CW - 6, CH - 8), 14, 14); ctx.addPath(p); ctx.fillPath() }
      ctx.setTextColor(isToday ? Color.white() : info ? (info.open ? C.blue : C.green) : col === 0 ? C.red : C.ink)
      ctx.setFont(info || isToday ? Font.boldSystemFont(26) : Font.systemFont(26))
      ctx.drawTextInRect(String(day), new Rect(col * CW, row * CH + 6, CW, CH - 6))
    }
    const img = body.addImage(ctx.getImage()); img.imageSize = new Size(7 * 24, rows * 21)
    body.addSpacer(8)
  }

  const list = body.addStack(); list.layoutVertically(); if (!small) list.size = new Size(104, 0)
  const items = d.today.open.slice(0, small ? 4 : 5)
  if (!items.length) txt(list, d.today.doneCount ? '오늘 할 일 끝! 🎉' : '오늘 할 일이 없어요', 13, C.mute)
  for (const t of items) { const l = list.addStack(); txt(l, t.time ? t.time + ' ' : '• ', 12, C.blue, true); txt(l, t.title, 14, C.ink, true); list.addSpacer(3) }
  if (d.today.openCount > items.length) txt(list, `+${d.today.openCount - items.length}개 더`, 12, C.mute)
  if (d.routinesTotal) { list.addSpacer(2); txt(list, `루틴 ${d.routinesTotal - d.routinesLeft}/${d.routinesTotal}`, 13, C.green, true) }
}

if (config.runsInWidget) Script.setWidget(w)
else await w.presentMedium()
Script.complete()
