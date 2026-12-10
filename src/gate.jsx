import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import Login from './login.jsx'
import NewPassword from './newpassword.jsx'
import App from './App.jsx'
import Consent from './consent.jsx'

export default function Gate() {
  const [session, setSession] = useState(undefined) // undefined: 확인 중
  const [recovery, setRecovery] = useState(false)   // 비밀번호 재설정 중

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      setSession(s)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return null
  if (recovery) return <NewPassword onDone={() => setRecovery(false)} />
  if (!session) return <Login />
  if (location.pathname === '/oauth/consent') return <Consent /> // 다른 앱의 연결 허용 화면
  return <App key={session.user.id} />
}