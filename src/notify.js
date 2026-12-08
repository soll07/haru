import { useEffect } from 'react'
import { hm, ymd, dayOf } from './util.js'

export const notifState = () => ('Notification' in window ? Notification.permission : 'unsupported')
export const askNotif = () => ('Notification' in window ? Notification.requestPermission() : Promise.resolve('unsupported'))

async function show(title, body) {
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg) reg.showNotification(title, { body, icon: './icon-192.png' })
  else new Notification(title, { body })
}

// 앱(탭)이 열려 있는 동안 20초마다 확인해서 시각이 된 항목을 알려준다.
export function useReminders(data) {
  useEffect(() => {
    const tick = () => {
      if (notifState() !== 'granted') return
      if (localStorage.getItem('haru:push') === '1') return // 푸시를 켰으면 서버가 보내므로 중복 방지
      const now = hm(), today = ymd()
      const fired = JSON.parse(localStorage.getItem('haru:fired') || '{}')
      const fire = (k, t, b) => { if (!fired[k]) { fired[k] = 1; show(t, b) } }
      data.todos.forEach((t) => !t.done && t.date === today && t.time === now && fire(`${t.id}${today}${now}`, '할 일', t.title))
      data.routines.forEach((r) => r.time === now && r.days.includes(dayOf(today)) && !r.log[today] && fire(`${r.id}${today}${now}`, '루틴', r.title))
      localStorage.setItem('haru:fired', JSON.stringify(Object.fromEntries(Object.entries(fired).filter(([k]) => k.includes(today)))))
    }
    tick()
    const id = setInterval(tick, 20000)
    return () => clearInterval(id)
  }, [data])
}
