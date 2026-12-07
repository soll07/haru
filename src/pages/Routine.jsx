import { useState } from 'react'
import { DAYS, uid, ymd, dayOf } from '../util.js'
import { Hero } from '../ui.jsx'
import { toggleRoutine } from './Calendar.jsx'

export default function Routine({ data, update }) {
  const [open, setOpen] = useState(null)
  const [gname, setGname] = useState('')
  const today = ymd()
  const total = data.routines.length
  return (<>
    <Hero tint="mint" title="루틴" desc={'묶음별로 반복할 일을 모아 두세요.\n체크하면 오늘의 완료에 반영되고, 캘린더에는 요일에 맞춰 자동으로 올라가요.'} chips={[[data.routines.filter((r) => r.days.includes(dayOf(today)) && r.log[today]).length, '오늘 완료'], [total, '루틴']]} v={1} />
    <div className="gcards">
      {data.groups.map((g) => {
        const rs = data.routines.filter((r) => r.group === g.id)
        const doneN = rs.filter((r) => r.log[today]).length
        return <div key={g.id} className={`glass gcard ${open === g.id ? 'open' : ''}`}>
          <button className="ghead" onClick={() => setOpen(open === g.id ? null : g.id)}>
            <span className="badge">{g.name[0]}</span><b>{g.name}</b><span className="muted">{doneN}/{rs.length}</span><span className="plus">{open === g.id ? '−' : '+'}</span>
          </button>
          {open === g.id && <GroupBody g={g} rs={rs} data={data} update={update} today={today} />}
        </div>
      })}
      <form className="glass gcard newg" onSubmit={(e) => { e.preventDefault(); if (!gname.trim()) return; update((d) => { d.groups.push({ id: uid(), name: gname.trim() }); return d }); setGname('') }}>
        <span className="badge">+</span><input value={gname} onChange={(e) => setGname(e.target.value)} placeholder="새 묶음 만들기 (예: 베란다)" /><button className="soft">만들기</button>
      </form>
    </div>
  </>)
}

function GroupBody({ g, rs, update, today }) {
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6])
  const tog = (i) => setDays((v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i].sort()))
  const add = (e) => { e.preventDefault(); if (!title.trim() || !days.length) return; update((d) => { d.routines.push({ id: uid(), title: title.trim(), group: g.id, time, days, log: {} }); return d }); setTitle('') }
  const total = (r) => Object.keys(r.log).length
  return (<div className="gbody">
    <ul className="rlist">{rs.map((r) => <li key={r.id} className={r.log[today] ? 'done' : ''}>
      <label><input type="checkbox" checked={!!r.log[today]} onChange={() => toggleRoutine(update, r.id, today)} /><span>{r.title}</span></label>
      <small>{r.days.length === 7 ? '매일' : r.days.map((d) => DAYS[d]).join('')}{r.time && ` ${r.time}`} · 누적 {total(r)}</small>
      <button className="x" onClick={() => update((d) => { d.routines = d.routines.filter((v) => v.id !== r.id); return d })}>✕</button></li>)}
      {!rs.length && <p className="muted empty-note">아직 루틴이 없어요.</p>}</ul>
    <form className="radd" onSubmit={add}>
      <div className="inrow"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="루틴 이름" /><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
      <div className="inrow days">{DAYS.map((d, i) => <button type="button" key={d} className={days.includes(i) ? 'on' : ''} onClick={() => tog(i)}>{d}</button>)}<button className="primary">추가</button></div>
    </form>
    {!g.base && <button className="linkbtn" onClick={() => update((d) => { d.groups = d.groups.filter((v) => v.id !== g.id); d.routines = d.routines.filter((r) => r.group !== g.id); return d })}>이 묶음 지우기</button>}
  </div>)
}
