import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { DEFAULT_GROUPS } from './data.js'

const OLD_KEY = 'haru:v1' // 예전에 브라우저에 저장하던 키 (처음 한 번 가져오기용)

const base = () => ({ todos: [], routines: [], groups: DEFAULT_GROUPS, memos: [], diary: {}, shop: [], ledger: [], vault: [], drawer: [], popped: 0, settings: { dark: false } })
const EMPTY = base() // 불러오는 동안 임시로 보여 줄 빈 데이터

// 저장된 데이터에 빠진 항목을 채워 줘요
const normalize = (raw) => {
  const d = { ...base(), ...raw }
  d.todos = d.todos.map((t) => ({ cat: '기타', ...t }))
  d.routines = d.routines.map((r) => ({ group: d.groups[0].id, ...r }))
  return d
}

export function useStore() {
  const [data, setData] = useState(null) // null = 아직 불러오는 중
  const [sync, setSync] = useState('saved') // 'saved' | 'saving' | 'error'
  const userId = useRef(null)
  const ready = useRef(false) // 불러오기가 끝나기 전에는 저장하지 않게 막는 표시
  const seq = useRef(0) // 저장 요청 번호 (오래된 요청의 결과가 최신 상태를 덮어쓰지 않게)
  const pending = useRef(null) // 서버에 아직 못 보낸 최신 데이터
  const timer = useRef(null) // 0.8초 저장 타이머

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

  // 서버로 보내기 (결과로 error를 돌려줌)
  const push = (d) => supabase.from('user_data').upsert({
    user_id: userId.current,
    data: d,
    updated_at: new Date().toISOString(),
  })

  // 2) data가 바뀌면 0.8초 뒤 저장 (연속 변경은 마지막 것만)
  useEffect(() => {
    if (!ready.current || !data) return
    const my = ++seq.current
    pending.current = data // 아직 서버에 못 보낸 최신 데이터
    setSync('saving')
    timer.current = setTimeout(async () => {
      const { error } = await push(data)
      if (error) console.error('저장 실패', error)
      else if (pending.current === data) pending.current = null // 방금 보낸 게 최신이면 비움
      if (my === seq.current) setSync(error ? 'error' : 'saved') // 최신 요청의 결과만 반영
    }, 800)
    return () => clearTimeout(timer.current)
  }, [data])

  // 3) 탭을 닫거나 숨기기 직전에, 기다리던 저장을 지금 바로 보냄
  useEffect(() => {
    const flush = () => {
      if (!pending.current) return
      clearTimeout(timer.current)
      const d = pending.current
      pending.current = null
      push(d).then(({ error }) => {
        if (error) { pending.current = d; setSync('error') } // 실패하면 다시 시도할 수 있게 남겨 둠
        else if (!pending.current) setSync('saved') // 그 사이 새 변경이 없을 때만 "맞춰졌어요"
      })
    }
    const onHide = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [])

  const update = (fn) => setData((d) => fn(structuredClone(d)))
  const retry = () => setData((d) => ({ ...d })) // 같은 내용으로 다시 저장 시도
  return [data ?? EMPTY, update, setData, data === null, sync, retry]
}
