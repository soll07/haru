import Puff from './Puff.jsx'
export function Hero({ tint, title, desc, chips = [], children, v = 0 }) {
  return (
    <section className={`hero hero-${tint}`}>
      <div className="hero-text">
        <h2>{title}</h2>
        {desc && <p>{desc}</p>}
        <div className="chips">{chips.map(([n, t], i) => <span key={i} className="chip"><b>{n}</b> {t}</span>)}{children}</div>
      </div>
      <Puff tint={tint} v={v} size={120} className="hero-puff" />
    </section>
  )
}
export function Modal({ title, onClose, children }) {
  return <div className="modal-bg" onClick={onClose}><div className="modal" onClick={(e) => e.stopPropagation()}><div className="modal-head"><b>{title}</b><button className="x" onClick={onClose}>✕</button></div>{children}</div></div>
}
export const Dot = ({ c }) => <i className="dot" style={{ background: c }} />
