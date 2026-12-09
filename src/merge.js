// 세 갈래 합치기: base(마지막으로 서버와 맞춘 상태) · local(내 화면) · server(지금 서버)
// 한쪽만 바뀐 부분은 그쪽을 쓰고, 양쪽이 바뀐 부분만 항목(id) 단위로 합쳐요.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const idList = (a) => Array.isArray(a) && a.every((x) => isObj(x) && x.id !== undefined)

function mergeList(base, local, server) {
  const bm = new Map(base.map((x) => [x.id, x]))
  const lm = new Map(local.map((x) => [x.id, x]))
  const sm = new Map(server.map((x) => [x.id, x]))
  const out = []
  for (const s of server) {
    const l = lm.get(s.id), b = bm.get(s.id)
    if (l) out.push(merge3(b, l, s)) // 양쪽에 있음 → 항목 안에서 다시 합침
    else if (!b) out.push(s) // 서버에서 새로 생김 (예: AI가 추가)
    else if (!same(s, b)) out.push(s) // 내가 지웠지만 서버에서 고쳐졌으면 살림
    // 내가 지웠고 서버는 그대로 → 삭제 유지
  }
  for (const l of local) {
    if (sm.has(l.id)) continue
    const b = bm.get(l.id)
    if (!b) out.push(l) // 내 화면에서 새로 만든 것
    else if (!same(l, b)) out.push(l) // 서버에서 지웠지만 내가 고쳤으면 살림
  }
  return out
}

export function merge3(base, local, server) {
  if (same(local, base)) return server // 나는 안 바꿨음 → 서버 것
  if (same(server, base)) return local // 서버는 안 바뀜 → 내 것
  if (same(local, server)) return local
  if (local === undefined) return server // 내가 지운 것보다 서버의 수정을 우선
  if (server === undefined) return local
  if (idList(local) && idList(server) && idList(base ?? [])) return mergeList(base ?? [], local, server)
  if (isObj(local) && isObj(server)) {
    const b = isObj(base) ? base : {}
    const out = {}
    for (const k of new Set([...Object.keys(local), ...Object.keys(server)])) {
      const v = merge3(b[k], local[k], server[k])
      if (v !== undefined) out[k] = v
    }
    return out
  }
  return local // 같은 값을 양쪽에서 다르게 바꿈 → 내 화면 우선
}
