import { useState } from 'react'
import { uid } from '../util.js'
import { Hero } from '../ui.jsx'
import Puff from '../Puff.jsx'

export default function Vault({ data, update }) {
  const [f, setF] = useState({ what: '', where: '', memo: '' })
  const [q, setQ] = useState('')
  const add = (e) => { e.preventDefault(); if (!f.what.trim() || !f.where.trim()) return; update((d) => { d.vault.unshift({ id: uid(), ...f, what: f.what.trim(), where: f.where.trim() }); return d }); setF({ what: '', where: '', memo: '' }) }
  const list = data.vault.filter((v) => !q.trim() || `${v.what} ${v.where} ${v.memo}`.includes(q.trim()))
  return (<>
    <Hero tint="mint" title="보관함" desc={'어디에 뒀는지,\n어떻게 하는 건지 적어 두는 곳'} chips={[[data.vault.length, '보관 중']]} v={2}>
      <input className="hero-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="검색 (예: 여권, 택배, 열쇠)" />
    </Hero>
    <form className="glass addbar" onSubmit={add}>
      <input value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} placeholder="무엇 (예: 여권)" />
      <input value={f.where} onChange={(e) => setF({ ...f, where: e.target.value })} placeholder="어디에 (예: 안방 서랍 둘째 칸)" />
      <input value={f.memo} onChange={(e) => setF({ ...f, memo: e.target.value })} placeholder="메모 (선택)" />
      <button className="primary">넣기</button>
      <p className="muted note full">비밀번호 같은 민감한 정보는 적지 않는 걸 추천해요. 백업 파일에도 그대로 들어가요.</p>
    </form>
    <section className="glass listcard">
      {list.length ? <ul className="vlist">{list.map((v) => <li key={v.id}><div><b>{v.what}</b><span>📍 {v.where}</span>{v.memo && <small>{v.memo}</small>}</div>
        <button className="x" onClick={() => update((d) => { d.vault = d.vault.filter((x) => x.id !== v.id); return d })}>✕</button></li>)}</ul>
        : <div className="empty-state"><Puff tint="mint" size={84} /><p>{q ? '찾는 게 없어요' : '아직 비어 있어요'}</p></div>}
    </section>
  </>)
}
