import { useState } from 'react'
import { uid, ymd } from '../util.js'
import { Hero } from '../ui.jsx'
import Puff from '../Puff.jsx'

const SC = [['식료품', '🥛'], ['생활용품', '🧺'], ['청소·욕실', '🧼'], ['고양이', '🐾'], ['건강', '💊'], ['기타', '🎁']]
const icon = (k) => (SC.find((c) => c[0] === k) || SC[5])[1]
export default function Shop({ data, update }) {
  const [name, setName] = useState('')
  const [cat, setCat] = useState('식료품')
  const [memo, setMemo] = useState('')
  const [f, setF] = useState('전체')
  const [showBought, setShowBought] = useState(false)
  const todo = data.shop.filter((x) => !x.bought && (f === '전체' || x.cat === f))
  const bought = data.shop.filter((x) => x.bought).sort((a, b) => b.boughtAt.localeCompare(a.boughtAt))
  const add = (e) => { e.preventDefault(); if (!name.trim()) return; update((d) => { d.shop.unshift({ id: uid(), name: name.trim(), cat, memo: memo.trim(), bought: false }); return d }); setName(''); setMemo('') }
  const set = (id, patch) => update((d) => { Object.assign(d.shop.find((x) => x.id === id), patch); return d })
  return (<>
    <Hero tint="pink" title="장보기" desc={'사야 할 것만 쭉 적어 두세요.\n샀으면 체크, 기록은 따로 남아요.'} chips={[[data.shop.filter((x) => !x.bought).length, '살 것'], [bought.length, '산 기록']]} v={4} />
    <form className="glass addbar" onSubmit={add}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="살 것 (예: 고양이 모래)" />
      <select value={cat} onChange={(e) => setCat(e.target.value)}>{SC.map(([k]) => <option key={k}>{k}</option>)}</select>
      <input value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="메모 (선택)" /><button className="primary">담기</button>
    </form>
    <section className="glass listcard">
      <div className="catbar">{[['전체', ''], ...SC].map(([k, e]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{e && <span className="emo">{e}</span>}{k}</button>)}</div>
      {todo.length ? <ul className="tlist top">{todo.map((x) => <li key={x.id} className="trow"><input type="checkbox" checked={false} onChange={() => set(x.id, { bought: true, boughtAt: ymd() })} />
        <span className="emo">{icon(x.cat)}</span><b>{x.name}</b>{x.memo && <em>{x.memo}</em>}
        <button className="x" onClick={() => update((d) => { d.shop = d.shop.filter((v) => v.id !== x.id); return d })}>✕</button></li>)}</ul>
        : <div className="empty-state"><Puff tint="pink" size={84} /><p>아직 비어 있어요. 사야 할 게 떠오르면 바로 담아 두세요</p></div>}
    </section>
    <button className="pillbtn" onClick={() => setShowBought(!showBought)}>산 기록 {bought.length}</button>
    {showBought && <section className="glass listcard"><ul className="tlist">{bought.map((x) => <li key={x.id} className="trow done"><span className="emo">{icon(x.cat)}</span><b>{x.name}</b><em>{x.boughtAt.slice(5).replace('-', '/')}</em>
      <button className="soft sm" onClick={() => set(x.id, { bought: false, boughtAt: null })}>다시 담기</button></li>)}{!bought.length && <p className="muted empty-note">아직 산 기록이 없어요.</p>}</ul></section>}
  </>)
}
