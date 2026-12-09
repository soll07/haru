import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { DEFAULT_GROUPS } from './data.js'
import { merge3 } from './merge.js'

const OLD_KEY = 'haru:v1' // 예전에 브라우저에 저장하던 키 (처음 한 번 가져오기용)

const base = () => ({ todos: [], routines: [], groups: DEFAULT_GROUPS, memos: [], diary: {}, shop: [], ledger: [], vault: [], drawer: [], popped: 0, settings: { dark: false } })
const EMPTY = base() // 불러오는 동안 임시로 보여 줄 빈 데이터

// 저장된 데이터에 빠진 항목을 채워 줘요
const normalize = (raw) => {
  const d = { ...base(), ...raw }
  d.todos = d.todos.map((t) => ({ cat: '기타', ...t }))
  d.routines = d.routines.map((r) => ({ group: d.groups[0].id, ...r }))
  d.settings = { morning: '08:00', ...d.settings } // 아침 요약 시각 ('' 이면 끔)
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
  const lastSeen = useRef(null) // 내가 마지막으로 본 서버 행의 updated_at (null = 서버에 행 없음)
  const base = useRef(null) // 그때의 서버 데이터 (합치기의 기준)
  const fromServer = useRef(null) // 서버에서 받은 그대로의 데이터 (다시 저장할 필요 없음)
  const busy = useRef(false) // 저장·새로고침이 진행 중

  // 1) 처음 한 번: 내 데이터 불러오기
  useEffect(() => {
    let cancelled = false
    async function init() {
      const { data: { session } } = await supabase.auth.getSession()
      const uid = session.user.id
      userId.current = uid
      const { data: row, error } = await supabase
        .from('user_data').select('data,updated_at').eq('user_id', uid).maybeSingle()
      if (cancelled) return
      if (error) { console.error('불러오기 실패', error); return }
      // 서버에 내 행이 있으면 그걸 쓰고, 없으면 예전 브라우저 기록으로 시작
      const raw = row ? row.data : JSON.parse(localStorage.getItem(OLD_KEY) || '{}')
      lastSeen.current = row ? row.updated_at : null
      base.current = row ? normalize(row.data) : normalize({})
      const first = normalize(raw)
      if (row) fromServer.current = first // 서버에서 받은 그대로면 열자마자 다시 저장하지 않음
      ready.current = true
      setData(first)
    }
    init()
    return () => { cancelled = true }
  }, [])

  // 서버 행을 "내가 본 것과 같을 때만" 바꿔요. 그 사이 다른 기기·AI가 바꿨다면 실패(conflict)
  const write = async (d) => {
    const now = new Date().toISOString()
    const uid = userId.current
    const q = lastSeen.current === null
      ? supabase.from('user_data').insert({ user_id: uid, data: d, updated_at: now }).select('updated_at')
      : supabase.from('user_data').update({ data: d, updated_at: now }).eq('user_id', uid).eq('updated_at', lastSeen.current).select('updated_at')
    const { data: rows, error } = await q
    if (error) return error.code === '23505' ? { conflict: true } : { error } // 23505: 그 사이 다른 기기가 행을 만듦
    if (!rows || rows.length === 0) return { conflict: true }
    return { ok: true, updated_at: rows[0].updated_at }
  }

  // 저장하기. 충돌하면 서버 최신본을 받아 합친 뒤 다시 시도 (최대 3번)
  const save = async (d) => {
    busy.current = true
    try {
      let cur = d
      for (let i = 0; i < 3; i++) {
        const r = await write(cur)
        if (r.ok) { lastSeen.current = r.updated_at; base.current = cur; return { merged: cur === d ? null : cur } }
        if (r.error) return { error: r.error }
        const { data: row, error } = await supabase
          .from('user_data').select('data,updated_at').eq('user_id', userId.current).maybeSingle()
        if (error) return { error }
        const server = row ? normalize(row.data) : normalize({})
        cur = merge3(base.current, cur, server)
        lastSeen.current = row ? row.updated_at : null
        base.current = server
      }
      return { error: new Error('다른 곳에서 계속 바뀌고 있어요') }
    } finally { busy.current = false }
  }

  // 합친 결과를 화면에 반영 (그 사이 내가 또 고쳤다면 그 위에 다시 합침)
  const applyMerged = (sent, merged) => setData((latest) => {
    if (latest === sent) { fromServer.current = merged; return merged }
    return merge3(sent, latest, merged)
  })

  // 2) data가 바뀌면 0.8초 뒤 저장 (연속 변경은 마지막 것만)
  useEffect(() => {
    if (!ready.current || !data) return
    if (data === fromServer.current) { pending.current = null; setSync('saved'); return } // 서버에서 받은 그대로면 저장 안 함
    const my = ++seq.current
    pending.current = data // 아직 서버에 못 보낸 최신 데이터
    setSync('saving')
    timer.current = setTimeout(async () => {
      const res = await save(data)
      if (res.error) console.error('저장 실패', res.error)
      else {
        if (pending.current === data) pending.current = null // 방금 보낸 게 최신이면 비움
        if (res.merged) applyMerged(data, res.merged)
      }
      if (my === seq.current) setSync(res.error ? 'error' : 'saved') // 최신 요청의 결과만 반영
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
      save(d).then((res) => {
        if (res.error) { pending.current = d; setSync('error') } // 실패하면 다시 시도할 수 있게 남겨 둠
        else {
          if (res.merged) applyMerged(d, res.merged)
          if (!pending.current) setSync('saved') // 그 사이 새 변경이 없을 때만 "맞춰졌어요"
        }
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

  // 4) 화면으로 돌아오거나 30초마다: 다른 기기·AI가 바꾼 게 있으면 받아서 합침
  useEffect(() => {
    const refresh = async () => {
      if (!ready.current || busy.current || document.visibilityState !== 'visible') return
      busy.current = true
      try {
        const { data: row, error } = await supabase
          .from('user_data').select('data,updated_at').eq('user_id', userId.current).maybeSingle()
        if (error || !row || row.updated_at === lastSeen.current) return
        const server = normalize(row.data)
        const old = base.current
        lastSeen.current = row.updated_at
        base.current = server
        setData((latest) => {
          const m = merge3(old, latest, server)
          if (m === server) fromServer.current = m // 내가 안 바꿨으면 그대로 받기만 (다시 저장 안 함)
          return m
        })
      } finally { busy.current = false }
    }
    const id = setInterval(refresh, 30000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const update = (fn) => setData((d) => fn(structuredClone(d)))
  const retry = () => setData((d) => ({ ...d })) // 같은 내용으로 다시 저장 시도
  return [data ?? EMPTY, update, setData, data === null, sync, retry]
}
