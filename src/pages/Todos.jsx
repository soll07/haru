import { useState } from 'react'
import { CATS, catColor } from '../data.js'
import { ymd, uid, rel } from '../util.js'
import { Hero, Dot } from '../ui.jsx'
import { toggleTodo } from './Calendar.jsx'
import TodoEdit from '../TodoEdit.jsx'

export default function Todos({ data, update, query }) {
  const [title, setTitle] = useState('')
  const [cat, setCat] = useState('건강')
  const [date, setDate] = useState(ymd())
  const [time, setTime] = useState('')
  const [filter, setFilter] = useState('전체')
  const [showDone, setShowDone] = useState(false)
  const [editing, setEditing] = useState(null) // 수정 중인 할 일 id
  const today = ymd(), q = query.trim()
  const add = (e) => { e.preventDefault(); if (!title.trim()) return; update((d) => { d.todos.push({ id: uid(), title: title.trim(), date, time, cat, done: false }); return d }); setTitle('') }
  const list = data.todos.filter((t) => (filter === '전체' || t.cat === filter) && (!q || t.title.includes(q)))
  const open = list.filter((t) => !t.done).sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))
  const groups = [['밀린 일', open.filter((t) => t.date < today), 'bad'], ['오늘', open.filter((t) => t.date === today)], ['다가오는 일', open.filter((t) => t.date > today)], ['완료', list.filter((t) => t.done).sort((a, b) => (b.doneDate || '').localeCompare(a.doneDate || ''))]]
  const row = (t) => <li key={t.id} className={`trow editable ${t.done ? 'done' : ''}`} title="눌러서 수정" onClick={() => setEditing(t.id)}>
    <input type="checkbox" checked={t.done} onClick={(e) => e.stopPropagation()} onChange={() => toggleTodo(update, t.id)} aria-label="완료" /><Dot c={catColor(t.cat)} /><b>{t.title}</b>
    <em className={!t.done && t.date < today ? 'bad' : ''}>{t.time && `${t.time} · `}{rel(t.date)}</em>
    <button className="x" aria-label="삭제" onClick={(e) => { e.stopPropagation(); update((d) => { d.todos = d.todos.filter((v) => v.id !== t.id); return d }) }}>✕</button></li>
  return (<>
    {editing && data.todos.find((t) => t.id === editing) && <TodoEdit todo={data.todos.find((t) => t.id === editing)} update={update} onClose={() => setEditing(null)} />}
    <Hero tint="sky" title="할 일 목록" desc="내 머릿속 대신 기억해 주는 곳" chips={[[data.todos.filter((t) => !t.done).length, '할 일'], [data.todos.filter((t) => !t.done && t.date === today).length, '오늘']]} />
    <form className="glass addbar" onSubmit={add}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="새 할 일 이름" />
      <button className="primary">+ 추가</button>
      <select value={cat} onChange={(e) => setCat(e.target.value)}>{CATS.map((c) => <option key={c.k}>{c.k}</option>)}</select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} /><input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
    </form>
    <section className="glass listcard">
      <div className="catbar">{['전체', ...CATS.map((c) => c.k)].map((k) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{k !== '전체' && <Dot c={catColor(k)} />}{k}</button>)}</div>
      {groups.map(([name, items, cls]) => name === '완료' ? (
        <div key={name}><button className="gh" onClick={() => setShowDone(!showDone)}><span>{name} <small>{items.length}</small></span><span>{showDone ? '⌃' : '⌄'}</span></button>{showDone && <ul className="tlist">{items.map(row)}</ul>}</div>
      ) : items.length > 0 && <div key={name}><div className={`gh ${cls || ''}`}><span>{name} <small>{items.length}</small></span></div><ul className="tlist">{items.map(row)}</ul></div>)}
      {!list.length && <p className="muted empty-note">{q ? '검색 결과가 없어요.' : '할 일이 없어요. 위에서 추가해 보세요.'}</p>}
    </section>
  </>)
}
