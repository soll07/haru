import { useState } from 'react'
import { uid, ymd, addMonths } from '../util.js'
import { Hero } from '../ui.jsx'
import Puff from '../Puff.jsx'

// 지출 분류 (수입은 분류 없이 "수입"으로만 기록)
const LC = [['식비', '🍚'], ['생활', '🧺'], ['교통', '🚌'], ['건강', '💊'], ['취미', '🎨'], ['고양이', '🐾'], ['기타', '🎁']]
const icon = (x) => (x.type === 'in' ? '💰' : (LC.find((c) => c[0] === x.cat) || LC[6])[1])
const won = (n) => n.toLocaleString('ko-KR') + '원'

export default function Ledger({ data, update }) {
  const [month, setMonth] = useState(ymd().slice(0, 7)) // 'YYYY-MM'
  const [type, setType] = useState('out')
  const [date, setDate] = useState(ymd())
  const [amt, setAmt] = useState('')
  const [cat, setCat] = useState('식비')
  const [memo, setMemo] = useState('')
  const list = data.ledger.filter((x) => x.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date))
  const sum = (t) => list.filter((x) => x.type === t).reduce((s, x) => s + x.amt, 0)
  const out = sum('out'), inc = sum('in')
  const byCat = LC.map(([k]) => [k, list.filter((x) => x.type === 'out' && x.cat === k).reduce((s, x) => s + x.amt, 0)]).filter((c) => c[1] > 0).sort((a, b) => b[1] - a[1])
  const days = [...new Set(list.map((x) => x.date))]
  const add = (e) => {
    e.preventDefault()
    const n = Math.round(Number(amt))
    if (!(n > 0)) return
    update((d) => { d.ledger.push({ id: uid(), date, type, amt: n, cat: type === 'out' ? cat : '수입', memo: memo.trim() }); return d })
    setAmt(''); setMemo(''); setMonth(date.slice(0, 7)) // 다른 달 날짜로 적었으면 그 달로 이동
  }
  const mv = (n) => setMonth(addMonths(month + '-01', n).slice(0, 7))
  return (<>
    <Hero tint="pink" title="가계부" desc={'쓴 돈과 들어온 돈을 가볍게 적어 두세요.\n한 달 합계와 어디에 많이 썼는지 한눈에 보여요.'} chips={[[won(out), '이번 달 지출'], [won(inc), '수입']]} v={4} />
    <form className="glass addbar" onSubmit={add}>
      <select value={type} onChange={(e) => setType(e.target.value)}><option value="out">지출</option><option value="in">수입</option></select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value || ymd())} />
      <input type="number" inputMode="numeric" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="금액 (원)" />
      {type === 'out' && <select value={cat} onChange={(e) => setCat(e.target.value)}>{LC.map(([k]) => <option key={k}>{k}</option>)}</select>}
      <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="메모 (선택)" /><button className="primary">기록</button>
    </form>
    <section className="glass listcard">
      <div className="lg-month"><button className="soft sm" onClick={() => mv(-1)}>‹</button><b>{month.replace('-', '년 ')}월</b><button className="soft sm" onClick={() => mv(1)}>›</button></div>
      <div className="lg-sum"><span>지출 <b>{won(out)}</b></span><span>수입 <b>{won(inc)}</b></span><span>합계 <b className={inc - out < 0 ? 'neg' : ''}>{won(inc - out)}</b></span></div>
      {byCat.length > 0 && <div className="lg-bars">{byCat.map(([k, v]) => <div key={k} className="lg-bar"><span>{icon({ type: 'out', cat: k })} {k}</span><i><u style={{ width: `${Math.round((v / out) * 100)}%` }} /></i><em>{won(v)}</em></div>)}</div>}
      {days.length ? days.map((day) => <div key={day}>
        <p className="lg-day">{day.slice(5).replace('-', '/')}</p>
        <ul className="tlist">{list.filter((x) => x.date === day).map((x) => <li key={x.id} className="trow">
          <span className="emo">{icon(x)}</span><b>{x.memo || x.cat}</b><em>{x.memo ? x.cat : ''}</em>
          <span className={x.type === 'in' ? 'lg-in' : 'lg-out'}>{x.type === 'in' ? '+' : '−'}{won(x.amt)}</span>
          <button className="x" onClick={() => update((d) => { d.ledger = d.ledger.filter((v) => v.id !== x.id); return d })}>✕</button></li>)}</ul>
      </div>) : <div className="empty-state"><Puff tint="pink" size={84} /><p>이 달에는 기록이 없어요. 오늘 쓴 돈부터 적어 보세요</p></div>}
    </section>
  </>)
}
