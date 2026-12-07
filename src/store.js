import { useEffect, useRef, useState } from 'react'
import {supabase} from './supabase.js'
import { DEFAULT_GROUPS } from './data.js'

const OLD_KEY = 'haru:v1' // 예전에 브라우저에 저장하던 키 (5단계 가져오기용)

const base = () => ({ todos: [], routines: [], groups: DEFAULT_GROUPS, memos: [], diary: {}, shop: [], vault: [], drawer: [], popped: 0, settings: { dark: false } })
const EMPTY = base() // 불러오는 동안 임시로 보여 줄 빈 데이터

// 저장된 데이터에 빠진 항목을 채워 줘요 (예전 코드의 load 안에 있던 부분)
const normalize = (raw) => {
  const d = { ...base(), ...raw }
  d.todos = d.todos.map((t) => ({ cat: '기타', ...t }))
  d.routines = d.routines.map((r) => ({ group: d.groups[0].id, ...r }))
  return d
}

export function useStore() {
  const [data, setData] = useState(null) // null = 아직 불러오는 중
  const userId = useRef(null)
  const ready = useRef(false) // 불러오기가 끝나기 전에는 저장하지 않게 막는 표시

  // 1) 처음 한 번: 내 데이터 불러오기
  useEffect(() => {
    let cancelled = false
    async function init() {
      const { data: { session } } = await supabase.auth.getSession()
      const uid = session.user.id
      userId.current = uid
      const { data: row, error } = await supabase
        .from('user_data').select('data').eq('user_id', uid).maybeSingle()
      if (cancelled) return
      if (error) { console.error('불러오기 실패', error); return }
      // 서버에 내 행이 있으면 그걸 쓰고, 없으면 예전 브라우저 기록으로 시작
      const raw = row ? row.data : JSON.parse(localStorage.getItem(OLD_KEY) || '{}')
      ready.current = true
      setData(normalize(raw))
    }
    init()
    return () => { cancelled = true }
  }, [])

  // 2) data가 바뀌면 0.8초 뒤 저장 (연속 변경은 마지막 것만)
  useEffect(() => {
    if (!ready.current || !data) return
    const t = setTimeout(async () => {
      const { error } = await supabase.from('user_data').upsert({
        user_id: userId.current,
        data,
        updated_at: new Date().toISOString(),
      })
      if (error) console.error('저장 실패', error)
    }, 800)
    let cancelled = false
    async function init() {
      const { data: { session } } = await supabase.auth.getSession()
      const uid = session.user.id
      userId.current = uid
      const { data: row, error } = await supabase
        .from('user_data').select('data').eq('user_id', uid).maybeSingle()
      if (cancelled) return
      if (error) { console.error('불러오기 실패', error); return }
      // 서버에 내 행이 있으면 그걸 쓰고, 없으면 예전 브라우저 기록으로 시작
      const raw = row ? row.data : JSON.parse(localStorage.getItem(OLD_KEY) || '{}')
      ready.current = true
      setData(normalize(raw))
    }
    init()
    return () => { cancelled = true }
  }, [])

  // 2) data가 바뀌면 0.8초 뒤 저장 (연속 변경은 마지막 것만)
  useEffect(() => {
    if (!ready.current || !data) return
    const t = setTimeout(async () => {
      const { error } = await supabase.from('user_data').upsert({
        user_id: userId.current,
        data,
        updated_at: new Date().toISOString(),
      })
      if (error) console.error('저장 실패', error)
    }, 800)
    return () => clearTimeout(t)
  }, [data])

  const update = (fn) => setData((d) => fn(structuredClone(d)))
  return [data ?? EMPTY, update, setData, data === null]
}
