import { useState } from 'react'
import { uid } from '../util.js'
import { Hero } from '../ui.jsx'
import Puff from '../Puff.jsx'

export default function Drawer({ data, update }) {
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const add = () => { if (!text.trim()) return; update((d) => { d.drawer.unshift({ id: uid(), text: text.trim(), pinned: false, at: Date.now() }); return d }); setText('') }
  const list = data.drawer.filter((n) => !q.trim() || n.text.includes(q.trim())).sort((a, b) => b.pinned - a.pinned || b.at - a.at)
  const key = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); add() } }
  return (<>
    <Hero tint="lav" title="조개 서랍" desc={'그때그때 주워 담은 사소한 것들.\n첫 줄이 제목이 돼요.'} chips={[[data.drawer.length, '메모'], [data.drawer.filter((n) => n.pinned).length, '고정']]} v={3}>
      <input className="hero-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="메모 검색" />
    </Hero>
    <section className="glass card">
      <textarea rows="3" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={key} placeholder="적어 둘 것 (예: 미용실 인스타 @abc / 와이파이 공유기 뒷면 확인)" />
      <div className="inrow between"><small className="muted">줄바꿈은 Enter · 바로 넣기는 Ctrl+Enter (맥은 ⌘+Enter)</small><button className="primary" onClick={add}>서랍에 넣기</button></div>
    </section>
    {list.length ? <div className="notes">{list.map((n) => { const [title, ...rest] = n.text.split('\n'); return (
      <article key={n.id} className={`glass note ${n.pinned ? 'pin' : ''}`}>
        <div className="note-head"><b>{title}</b><span><button className="x" title="고정" onClick={() => update((d) => { const x = d.drawer.find((v) => v.id === n.id); x.pinned = !x.pinned; return d })}>{n.pinned ? '📌' : '📍'}</button>
          <button className="x" onClick={() => update((d) => { d.drawer = d.drawer.filter((v) => v.id !== n.id); return d })}>✕</button></span></div>
        {rest.join('\n').trim() && <p>{rest.join('\n').trim()}</p>}</article>) })}</div>
      : <section className="glass listcard"><div className="empty-state"><Puff tint="lav" size={84} /><p>아직 비어 있어요. 떠오른 사소한 정보를 바로 넣어 두세요</p></div></section>}
  </>)
}
