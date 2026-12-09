// 매 분 호출되어, 지금 시각(한국 시간)에 알려야 할 할 일·루틴을 찾아 웹 푸시를 보낸다.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const env = (k: string) => Deno.env.get(k) ?? ''
const supabase = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'))
webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'))

// 한국 시간의 날짜(YYYY-MM-DD), 시각(HH:MM), 요일(0=일)
function nowKST() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short',
    }).formatToParts(new Date()).map((x) => [x.type, x.value]),
  )
  const hour = p.hour === '24' ? '00' : p.hour
  return { today: `${p.year}-${p.month}-${p.day}`, hm: `${hour}:${p.minute}`, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) }
}

Deno.serve(async (req) => {
  // 예약 실행만 호출할 수 있게 비밀 값 확인
  if (req.headers.get('x-cron-secret') !== env('CRON_SECRET') || !env('CRON_SECRET')) {
    return new Response('forbidden', { status: 403 })
  }
  const { today, hm, dow } = nowKST()

  const { data: subs, error } = await supabase.from('push_subs').select('endpoint,user_id,p256dh,auth')
  if (error) return new Response(error.message, { status: 500 })
  if (!subs?.length) return new Response('no subs')

  const userIds = [...new Set(subs.map((s) => s.user_id))]
  const { data: rows } = await supabase.from('user_data').select('user_id,data').in('user_id', userIds)

  let sent = 0
  for (const row of rows ?? []) {
    const d = row.data ?? {}
    const items: { title: string; body: string }[] = []
    for (const t of d.todos ?? []) if (!t.done && t.date === today && t.time === hm) items.push({ title: '할 일', body: t.title })
    for (const r of d.routines ?? []) if (r.time === hm && (r.days ?? []).includes(dow) && !(r.log ?? {})[today]) items.push({ title: '루틴', body: r.title })

    // 아침 요약: 설정한 시각(기본 08:00, ''이면 끔)에 한 번
    const morning = d.settings?.morning ?? '08:00'
    if (morning && morning === hm) {
      const todos = d.todos ?? []
      const todayLeft = todos.filter((t) => !t.done && t.date === today)
      const overdue = todos.filter((t) => !t.done && typeof t.date === 'string' && t.date < today)
      const routinesLeft = (d.routines ?? []).filter((r) => (r.days ?? []).includes(dow) && !(r.log ?? {})[today])
      if (todayLeft.length || overdue.length || routinesLeft.length) {
        const parts = [`오늘 할 일 ${todayLeft.length}개`]
        if (overdue.length) parts.push(`밀린 일 ${overdue.length}개`)
        const tail = []
        if (routinesLeft.length) tail.push(`루틴 ${routinesLeft.length}개`)
        const names = todayLeft.slice(0, 2).map((t) => t.title)
        items.push({ title: `☀️ ${parts.join(' · ')}`, body: [...tail, ...names].join(' · ') || '오늘도 천천히 가요' })
      }
    }
    if (!items.length) continue

    for (const s of subs.filter((x) => x.user_id === row.user_id)) {
      for (const it of items) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify(it),
          )
          sent++
        } catch (e) {
          // 구독이 만료됐으면(404/410) 정리
          if (e.statusCode === 404 || e.statusCode === 410) {
            await supabase.from('push_subs').delete().eq('endpoint', s.endpoint)
            break
          }
          console.error('푸시 실패', e.statusCode, e.body)
        }
      }
    }
  }
  return new Response(`ok ${hm} sent=${sent}`)
})
