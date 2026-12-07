import { ymd } from './util.js'
export const CATS = [
  { k: '건강', c: '#86d0fb' }, { k: '업무', c: '#7fd6b2' }, { k: '친구', c: '#b79df0' },
  { k: '집안일', c: '#f4a6c6' }, { k: '공과금', c: '#ffc59a' }, { k: '기타', c: '#f6d27a' },
]
export const catColor = (k) => (CATS.find((c) => c.k === k) || CATS[5]).c
export const MOODS = [['😣', '많이 힘들어요'], ['🙁', '별로예요'], ['😐', '그냥 그래요'], ['🙂', '괜찮아요'], ['😄', '아주 좋아요']]
export const ENERGY = ['바닥', '낮음', '보통', '좋음', '넘침']
export const TIERS = [
  { n: 1, name: '새싹 퐁이', v: 0 }, { n: 10, name: '수줍은 퐁이', v: 1 }, { n: 30, name: '반짝 퐁이', v: 2 },
  { n: 60, name: '리본 퐁이', v: 3 }, { n: 100, name: '왕관 퐁이', v: 4 }, { n: 150, name: '멋쟁이 퐁이', v: 5 }, { n: 200, name: '전설의 퐁이', v: 6 },
]
export const DEFAULT_GROUPS = ['욕실', '빨래', '현관', '주방', '침실', '건강·생활'].map((name, i) => ({ id: 'g' + i, name, base: true }))

// 완료 이력: [{date, title, kind:'todo'|'routine', id, cat}]
export function completions(data) {
  const out = []
  data.todos.forEach((t) => t.done && out.push({ date: t.doneDate || t.date, title: t.title, kind: 'todo', id: t.id, cat: t.cat }))
  data.routines.forEach((r) => Object.keys(r.log).forEach((d) => out.push({ date: d, title: r.title, kind: 'routine', id: r.id, cat: groupName(data, r.group) })))
  return out
}
export const groupName = (data, id) => data.groups.find((g) => g.id === id)?.name || '루틴'
export const today = ymd
