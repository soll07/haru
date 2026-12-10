import { useState } from 'react'
import { CATS, catColor, completions } from '../data.js'
import { ymd, uid, DAYS, dayOf, addDays, addMonths, weekStart, label, greeting, diffDays, hm } from '../util.js'
import { Dot } from '../ui.jsx'
import TodoEdit from '../TodoEdit.jsx'

export function toggleTodo(update, id) { update((d) => { const t = d.todos.find((v) => v.id === id); t.done = !t.done; t.doneDate = t.done ? ymd() : null; return d }) }
export function toggleRoutine(update, id, date) { update((d) => { const r = d.routines.find((v) => v.id === id); r.log[date] ? delete r.log[date] : (r.log[date] = true); return d }) }

export function streakOf(data) {
  const days = new Set(completions(data).map((c) => c.date))
  let d = ymd(), n = 0
  if (!days.has(d)) d = addDays(d, -1)
  while (days.has(d)) { n++; d = addDays(d, -1) }
  return n
}

export default function CalendarPage({ data, update, sel, setSel, query }) {
  const [view, setView] = useState('month')
  const [cat, setCat] = useState('전체')
  const [showTodo, setShowTodo] = useState(true)
  const [showRoutine, setShowRoutine] = useState(true)
  const today = ymd()
  const q = query.trim()
  const okTodo = (t) => (cat === '전체' || t.cat === cat) && (!q || t.title.includes(q))
  const routinesOn = (s) => (showRoutine && cat === '전체' ? data.routines.filter((r) => r.days.includes(dayOf(s)) && (!q || r.title.includes(q))) : [])
  const todosOn = (s) => (showTodo ? data.todos.filter((t) => t.date === s && okTodo(t)) : [])

  const first = sel.slice(0, 8) + '01'
  const start = view === 'week' ? weekStart(sel) : weekStart(first)
  const count = view === 'week' ? 7 : Math.ceil((dayOf(first) + new Date(+sel.slice(0, 4), +sel.slice(5, 7), 0).getDate()) / 7) * 7
  const days = Array.from({ length: count }, (_, i) => addDays(start, i))
  const inMonth = (s) => s.slice(0, 7) === sel.slice(0, 7)
  const nav = (n) => setSel(view === 'week' ? addDays(sel, n * 7) : addMonths(sel, n))

  const tdTodos = data.todos.filter((t) => t.date === today)
  const tdRoutines = data.routines.filter((r) => r.days.includes(dayOf(today)))
  const total = tdTodos.length + tdRoutines.length
  const done = tdTodos.filter((t) => t.done).length + tdRoutines.filter((r) => r.log[today]).length
  const wk = weekStart(today)
  const weekDone = completions(data).filter((c) => diffDays(c.date, wk) >= 0 && diffDays(c.date, wk) < 7).length
  const overdue = data.todos.filter((t) => !t.done && t.date < today).length
  const streak = streakOf(data)
  const now = new Date()
  const monthTodos = data.todos.filter((t) => inMonth(t.date))
  const monthDone = monthTodos.filter((t) => t.done).length

  return (<>
    <div className="greet"><h2>{greeting()}</h2><span className="muted">{label(today)}</span><span className="clock">{hm(now)}</span></div>
    <div className="stats glass">
      <div className="ring"><svg viewBox="0 0 44 44" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6cc0f2" /><stop offset="1" stopColor="#cbb8f3" /></linearGradient></defs><circle className="rbg" cx="22" cy="22" r="18" /><circle className="rfg" cx="22" cy="22" r="18" pathLength="100" strokeDasharray={`${total ? Math.round((done / total) * 100) : 0} 100`} style={{ opacity: done ? 1 : 0 }} /></svg><b>{done}/{total}</b></div>
      <div className="stat"><small>오늘의 할 일</small><b>{total - done > 0 ? `${total - done}개 남았어요` : total ? '모두 끝냈어요 🎉' : '여유로운 날'}</b></div>
      <div className="stat"><small>이어온 날</small><b>{streak ? `${streak}일` : '새 시작'}</b></div>
      <div className="stat"><small>이번 주 완료</small><b>{weekDone}개</b></div>
      <div className="stat"><small>밀린 일</small><b className={overdue ? 'bad' : ''}>{overdue}개</b></div>
    </div>
    <div className="cal-layout">
      <section className="glass cal">
        <div className="cal-head">
          <div><h3>{sel.slice(0, 4)}년 {+sel.slice(5, 7)}월</h3><small className="muted">{monthDone} / {monthTodos.length} 완료</small></div>
          <div className="navs"><button className="round" onClick={() => nav(-1)}>‹</button><button className="pillbtn" onClick={() => setSel(today)}>오늘</button><button className="round" onClick={() => nav(1)}>›</button></div>
        </div>
        <div className="catbar">
          {['전체', ...CATS.map((c) => c.k)].map((k) => <button key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{k !== '전체' && <Dot c={catColor(k)} />}{k}</button>)}
        </div>
        <div className="toggles">
          <label className="sw"><input type="checkbox" checked={showTodo} onChange={() => setShowTodo(!showTodo)} /><i />일정</label>
          <label className="sw"><input type="checkbox" checked={showRoutine} onChange={() => setShowRoutine(!showRoutine)} /><i />루틴</label>
          <div className="seg"><button className={view === 'month' ? 'on' : ''} onClick={() => setView('month')}>월간</button><button className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}>주간</button></div>
        </div>
        <div className={`cgrid ${view}`}>
          {DAYS.map((d, i) => <div key={d} className={`dow ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}`}>{d}</div>)}
          {days.map((s) => {
            const items = [...routinesOn(s).map((r) => ({ id: r.id, t: r.title, done: !!r.log[s], r: true })), ...todosOn(s).map((t) => ({ id: t.id, t: t.title, done: t.done, c: t.cat }))]
            const max = view === 'week' ? 12 : 2
            return <button key={s} className={`day ${s === sel ? 'sel' : ''} ${inMonth(s) || view === 'week' ? '' : 'out'}`} onClick={() => setSel(s)}>
              <span className={`num ${s === today ? 'today' : ''}`}>{+s.slice(8)}</span>
              {items.slice(0, max).map((it) => <span key={it.id} className={`tchip ${it.r ? 'r' : ''} ${it.done ? 'done' : ''}`} style={it.c ? { '--c': catColor(it.c) } : null}>{it.t}</span>)}
              {items.length > max && <small className="more">+{items.length - max}</small>}
            </button>
          })}
        </div>
      </section>
      <DayPanel data={data} update={update} date={sel} setDate={setSel} routinesOn={showRoutine} />
    </div>
  </>)
}

function DayPanel({ data, update, date, setDate, routinesOn }) {
  const [editing, setEditing] = useState(null) // 수정 중인 할 일 id
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('') // 시간 칸 (제목에 15:00처럼 써도 됨)
  const [cat, setCat] = useState('기타')
  const todos = data.todos.filter((t) => t.date === date).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))
  const routines = routinesOn ? data.routines.filter((r) => r.days.includes(dayOf(date))) : []
  const done = todos.filter((t) => t.done).length + routines.filter((r) => r.log[date]).length
  const add = (e) => {
    e.preventDefault(); const m = title.match(/(\d{1,2}):(\d{2})/)
    const t = title.replace(/\d{1,2}:\d{2}/, '').trim() || title.trim(); if (!t) return
    update((d) => { d.todos.push({ id: uid(), title: t, date, time: m ? `${m[1].padStart(2, '0')}:${m[2]}` : time, cat, done: false }); return d }); setTitle(''); setTime('')
  }
  return (
    <aside className="glass panel">
      <div className="panel-head"><button className="round" onClick={() => setDate(addDays(date, -1))}>‹</button><div><b>{date === ymd() ? '오늘 할 일' : '할 일'}</b><small className="muted">{label(date)} · {done}/{todos.length + routines.length} 완료</small></div><button className="round" onClick={() => setDate(addDays(date, 1))}>›</button></div>
      <ul className="plist">
        {routines.map((r) => <li key={r.id} className={r.log[date] ? 'done' : ''}><label><input type="checkbox" checked={!!r.log[date]} onChange={() => toggleRoutine(update, r.id, date)} /><span>🔁 {r.title}</span></label>{r.time && <small>{r.time}</small>}</li>)}
        {todos.map((t) => <li key={t.id} className={`editable ${t.done ? 'done' : ''}`} title="눌러서 수정" onClick={() => setEditing(t.id)}><div className="lbl"><input type="checkbox" checked={t.done} onClick={(e) => e.stopPropagation()} onChange={() => toggleTodo(update, t.id)} aria-label="완료" /><span><Dot c={catColor(t.cat)} />{t.title}</span></div>{t.time && <small>{t.time}</small>}
          <button className="x" aria-label="삭제" onClick={(e) => { e.stopPropagation(); update((d) => { d.todos = d.todos.filter((v) => v.id !== t.id); return d }) }}>✕</button></li>)}
        {!todos.length && !routines.length && <p className="muted empty-note">비어 있어요. 아래에서 추가해 보세요.</p>}
      </ul>
      <form className="panel-add" onSubmit={add}>
        <input className="add-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="할 일 추가하기 (예: 15:00 병원)" />
        <div className="add-row">
          <label className="timef"><span>⏰</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="시간 (선택)" /></label>
          <button className="primary">+ 추가</button>
        </div>
        <div className="cats">분류{CATS.map((c) => <button type="button" key={c.k} className={cat === c.k ? 'on' : ''} onClick={() => setCat(c.k)}><Dot c={c.c} />{c.k}</button>)}</div>
      </form>
      {editing && data.todos.find((t) => t.id === editing) && <TodoEdit todo={data.todos.find((t) => t.id === editing)} update={update} onClose={() => setEditing(null)} />}
    </aside>
  )
}
