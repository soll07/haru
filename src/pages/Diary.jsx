import { useEffect, useState } from 'react'
import { MOODS, ENERGY } from '../data.js'
import { ymd, addDays, weekStart, label } from '../util.js'
import { Hero } from '../ui.jsx'
import { getPhoto, setPhoto, delPhoto } from '../photos.js'

const WK = ['월', '화', '수', '목', '금', '토', '일']
export default function Diary({ data, update }) {
  const [date, setDate] = useState(ymd())
  const [url, setUrl] = useState(null)
  const e = data.diary[date] || {}
  const set = (patch) => update((d) => { d.diary[date] = { ...e, ...patch }; return d })
  useEffect(() => {
    let u, alive = true
    getPhoto(date).then((b) => { if (alive) { u = b ? URL.createObjectURL(b) : null; setUrl(u) } })
    return () => { alive = false; u && URL.revokeObjectURL(u) }
  }, [date])
  const pick = async (ev) => { const f = ev.target.files[0]; if (!f) return; const b = await setPhoto(date, f); setUrl(URL.createObjectURL(b)); ev.target.value = '' }

  const monday = (() => { const s = weekStart(date); return date === s ? addDays(s, -6) : addDays(s, 1) })()
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const last7 = Array.from({ length: 7 }, (_, i) => data.diary[addDays(ymd(), -i)]).filter((x) => x && (x.text || typeof x.mood === 'number'))
  const avg = (k) => { const v = last7.map((x) => x[k]).filter((x) => typeof x === 'number' || (k === 'sleep' && x)).map(Number); return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : '–' }
  return (<>
    <Hero tint="lav" title="하루 일기" desc="오늘을 가볍게 기록해요. 필요한 항목만 골라도 괜찮아요." chips={[[last7.length + '일', '최근 7일 기록'], [avg('sleep'), '평균 수면'], [avg('mood') === '–' ? '–' : MOODS[Math.round(avg('mood'))][0], '평균 기분']]} v={2} />
    <div className="glass datecard"><button className="round" onClick={() => setDate(addDays(date, -1))}>‹</button><div><b>{date === ymd() ? '오늘' : label(date)}</b><small className="muted">{label(date)}</small></div><button className="round" disabled={date >= ymd()} onClick={() => setDate(addDays(date, 1))}>›</button></div>
    <section className="glass card">
      <div className="card-head"><b>이번 주 무드 트래커</b><small className="muted">수면 · 기분을 한눈에 볼 수 있어요</small></div>
      <div className="tracker">
        <span />{week.map((d, i) => <span key={d} className={`th ${d === date ? 'sel' : ''}`}>{WK[i]}</span>)}
        <b>수면</b>{week.map((d) => <span key={d} className="tc">{data.diary[d]?.sleep ? `${data.diary[d].sleep}h` : ''}</span>)}
        <b>기분</b>{week.map((d) => <span key={d} className="tc">{typeof data.diary[d]?.mood === 'number' ? MOODS[data.diary[d].mood][0] : ''}</span>)}
      </div>
    </section>
    <div className="two">
      <section className="glass card">
        <div className="card-head"><b>오늘의 기분</b></div>
        <div className="faces">{MOODS.map(([f, t], i) => <button key={t} className={e.mood === i ? 'on' : ''} onClick={() => set({ mood: e.mood === i ? null : i })}><span>{f}</span><small>{t}</small></button>)}</div>
        <div className="card-head"><b>에너지</b></div>
        <div className="faces">{ENERGY.map((t, i) => <button key={t} className={e.energy === i ? 'on' : ''} onClick={() => set({ energy: e.energy === i ? null : i })}>
          <span className="bars">{[0, 1, 2, 3, 4].map((b) => <i key={b} className={b <= i ? 'f' : ''} style={{ height: 6 + b * 4 }} />)}</span><small>{t}</small></button>)}</div>
        <div className="card-head"><b>수면 시간</b></div>
        <div className="sleep"><input type="number" min="0" max="24" step="0.5" value={e.sleep ?? ''} onChange={(ev) => set({ sleep: ev.target.value })} placeholder="예: 7" /> 시간</div>
      </section>
      <section className="glass card">
        <div className="card-head"><b>오늘의 메모</b></div>
        <textarea rows="6" value={e.text || ''} onChange={(ev) => set({ text: ev.target.value })} placeholder="오늘은 어땠나요? 한 줄이면 충분해요." />
        <div className="card-head"><b>오늘의 사진</b></div>
        <div className="photo">
          {url ? <img src={url} alt="오늘의 사진" /> : <label className="empty">📷 사진 한 장 올리기<input type="file" accept="image/*" hidden onChange={pick} /></label>}
          {url && <button className="x float" onClick={async () => { await delPhoto(date); setUrl(null) }}>✕</button>}
        </div>
      </section>
    </div>
  </>)
}
