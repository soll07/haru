export const pad = (n) => String(n).padStart(2, '0')
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hm = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const uid = () => Math.random().toString(36).slice(2, 10)
export const DAYS = ['일', '월', '화', '수', '목', '금', '토']
export const toDate = (s) => new Date(s + 'T00:00:00')
export const dayOf = (s) => toDate(s).getDay()
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d) }
export const addMonths = (s, n) => { const d = toDate(s); d.setDate(1); d.setMonth(d.getMonth() + n); return ymd(d) }
export const weekStart = (s) => addDays(s, -dayOf(s))
export const diffDays = (a, b) => Math.round((toDate(a) - toDate(b)) / 86400000)
export const label = (s) => { const d = toDate(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${DAYS[d.getDay()]})` }
export const rel = (s) => { const n = diffDays(s, ymd()); return n === 0 ? '오늘' : n === 1 ? '내일' : n > 0 ? `${n}일 후` : `${-n}일 지남` }
export const greeting = () => { const h = new Date().getHours(); return h < 5 ? '포근한 새벽이에요' : h < 11 ? '좋은 아침이에요' : h < 14 ? '활기찬 점심이에요' : h < 18 ? '나른한 오후예요' : h < 22 ? '편안한 저녁이에요' : '고요한 밤이에요' }
