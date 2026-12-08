import { supabase } from './supabase.js'

const KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY // 공개키 (비밀키 아님)

// base64url 문자열 -> 브라우저가 요구하는 바이트 배열
const toBytes = (s) => {
  const raw = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

// 푸시를 못 쓰는 이유: 'key'(공개키 없음) | 'browser'(이 브라우저/모드는 푸시 불가, 아이폰은 홈 화면 앱에서만 가능) | null(가능)
export const pushReason = () => (!KEY ? 'key' : 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? null : 'browser')

export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!KEY

const getSub = async () => {
  const reg = await navigator.serviceWorker.getRegistration()
  return reg ? reg.pushManager.getSubscription() : null
}

export const pushOn = async () => !!(await getSub())

// 알림 권한 요청 -> 푸시 구독 -> 서버(push_subs)에 저장. 성공하면 true
export async function enablePush() {
  if ((await Notification.requestPermission()) !== 'granted') return false
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(KEY) }))
  const j = sub.toJSON()
  const { error } = await supabase.from('push_subs').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }, { onConflict: 'endpoint' })
  if (error) { console.error('푸시 구독 저장 실패', error); await sub.unsubscribe(); return false }
  localStorage.setItem('haru:push', '1')
  return true
}

export async function disablePush() {
  const sub = await getSub()
  if (sub) {
    await supabase.from('push_subs').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
  localStorage.removeItem('haru:push')
}
