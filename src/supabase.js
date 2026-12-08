import { createClient } from '@supabase/supabase-js'

// 탭을 닫는 순간에 보낸 저장 요청도 끝까지 가도록 keepalive를 켠다.
// keepalive 요청은 본문이 약 64KB를 넘으면 안 되므로, 작은 JSON 요청에만 붙인다.
const enc = new TextEncoder()
const keepaliveFetch = (url, options = {}) => {
  const small = typeof options.body === 'string' && enc.encode(options.body).length < 60000
  return fetch(url, small ? { ...options, keepalive: true } : options)
}

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  { global: { fetch: keepaliveFetch } },
)
