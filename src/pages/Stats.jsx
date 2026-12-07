import { TIERS, completions, catColor } from '../data.js'
import { ymd, weekStart, addDays, DAYS, diffDays } from '../util.js'
import { Hero } from '../ui.jsx'
import Puff from '../Puff.jsx'
import { toggleTodo, toggleRoutine } from './Calendar.jsx'

export default function Stats({ data, update }) {
  const all = completions(data)
  const total = all.length
  const ws = weekStart(ymd())
  const week = DAYS.map((_, i) => all.filter((c) => c.date === addDays(ws, i)).length)
  const max = Math.max(1, ...week)
  const byCat = {}; all.forEach((c) => { byCat[c.cat] = (byCat[c.cat] || 0) + 1 })
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const recent = [...all].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8)
  const got = TIERS.filter((t) => total >= t.n).length
  const next = TIERS.find((t) => total < t.n)
  return (<>
    <Hero tint="pink" title="달성 기록" desc={'한 만큼 쌓여요.\n못 한 날이 있어도 줄어들지 않아요.'} chips={[[week.reduce((a, b) => a + b, 0), '이번 주'], [total, '누적']]} v={4} />
    <div className="two">
      <section className="glass card"><div className="card-head"><b>이번 주</b><small className="muted">{week.reduce((a, b) => a + b, 0)}개 완료</small></div>
        <div className="wbars">{week.map((n, i) => <div key={i} className={i === new Date().getDay() ? 'today' : ''}><span style={{ height: `${(n / max) * 100}%` }}>{n > 0 && <small>{n}</small>}</span><em>{DAYS[i]}</em></div>)}</div></section>
      <section className="glass card"><div className="card-head"><b>퐁이 컬렉션</b><small className="muted">누적 {total}개</small></div>
        <div className="coll">{TIERS.map((t) => <div key={t.n} className={total >= t.n ? 'got' : ''}><Puff tint={['sky', 'mint', 'lav', 'pink', 'sun', 'sky', 'lav'][t.v]} v={t.v} size={64} locked={total < t.n} /><b>{total >= t.n ? t.name : '???'}</b><small>{t.n}개 완료</small></div>)}</div>
        <p className="muted next">{next ? `다음 퐁이까지 ${next.n - total}개 남았어요` : '모든 퐁이를 모았어요! 🎉'} ({got}/{TIERS.length})</p></section>
      <section className="glass card"><div className="card-head"><b>많이 한 곳</b></div>
        {top.length ? top.map(([k, n]) => <div className="hbar" key={k}><span>{k}</span><i><u style={{ width: `${(n / top[0][1]) * 100}%`, background: catColor(k) }} /></i><b>{n}</b></div>) : <p className="muted empty-note">아직 완료한 일이 없어요.</p>}</section>
      <section className="glass card"><div className="card-head"><b>최근 한 일</b></div>
        {recent.map((c, i) => <div className="recent" key={i}><small>{c.date.slice(5).replace('-', '/')}</small><span>{c.title}</span>
          <button className="round sm" title="되돌리기" onClick={() => (c.kind === 'todo' ? toggleTodo(update, c.id) : toggleRoutine(update, c.id, c.date))}>↺</button></div>)}
        {!recent.length && <p className="muted empty-note">완료하면 여기에 쌓여요.</p>}</section>
    </div>
  </>)
}
