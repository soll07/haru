import { useRef, useState } from 'react'
import { uid } from '../util.js'
import { Hero } from '../ui.jsx'

const hash = (s) => { let h = [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) >>> 0; h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) >>> 0; return (h ^ (h >>> 16)) >>> 0 }
export default function Memo({ data, update }) {
  const [text, setText] = useState('')
  const [pop, setPop] = useState(null)
  const last = useRef({})
  const add = (e) => { e.preventDefault(); if (!text.trim()) return; update((d) => { d.memos.unshift({ id: uid(), text: text.trim(), at: Date.now() }); return d }); setText('') }
  const tap = (m) => {
    const now = Date.now()
    if (now - (last.current[m.id] || 0) < 380) { setPop(m.id); setTimeout(() => { update((d) => { d.memos = d.memos.filter((v) => v.id !== m.id); d.popped = (d.popped || 0) + 1; return d }); setPop(null) }, 360) }
    last.current[m.id] = now
  }
  const fmt = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
  return (<>
    <Hero tint="lav" title="생각 메모" desc={'떠오른 건 일단 던져 두세요.\n바닷속에 떠다니다가, 필요할 때 건져요.\n두 번 누르면 톡! 터져서 사라져요.'} chips={[[data.memos.length, '떠다니는 생각'], [data.popped || 0, '정리함']]} v={3} />
    <form className="glass addbar" onSubmit={add}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="떠오른 걸 바로 적기" /><button className="primary">던지기</button></form>
    <div className="sea">
      {data.memos.map((m) => { const h = hash(m.id); const size = 96 + (h % 40)
        return <button key={m.id} className={`bubble ${pop === m.id ? 'pop' : ''}`} title={m.text} onClick={() => tap(m)}
          style={{ left: `${4 + (h % 74)}%`, top: `${5 + ((h >>> 8) % 62)}%`, width: size, height: size, animationDelay: `${(h % 40) / 10}s`, animationDuration: `${5 + (h % 4)}s` }}>
          <span>{m.text.length > 22 ? m.text.slice(0, 22) + '…' : m.text}</span><small>{fmt(m.at)}</small></button> })}
      {!data.memos.length && <p className="sea-empty">바닷속이 고요해요. 생각을 하나 던져 보세요 🫧</p>}
    </div>
  </>)
}
