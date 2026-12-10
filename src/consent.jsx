import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

// Supabase OAuth 2.1 서버의 "동의 화면". 폰의 Claude·ChatGPT 같은 앱이 내 할 일에 접근하려 할 때 열려요.
// 주소: /oauth/consent?authorization_id=...  (Supabase 대시보드의 Authorization Path와 같아야 해요)
export default function Consent() {
  const id = new URLSearchParams(location.search).get('authorization_id')
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) { setErr('잘못된 주소예요. 연결하려는 앱에서 다시 시도해 주세요.'); return }
    supabase.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => {
      if (error) return setErr(error.message || '요청을 불러오지 못했어요.')
      if (!('authorization_id' in data)) return location.replace(data.redirect_url) // 이미 허용한 앱
      setD(data)
    })
  }, [id])

  async function decide(ok) {
    setBusy(true)
    const { data, error } = ok
      ? await supabase.auth.oauth.approveAuthorization(id)
      : await supabase.auth.oauth.denyAuthorization(id)
    if (error) { setBusy(false); return setErr(error.message || '처리하지 못했어요.') }
    location.replace(data.redirect_url)
  }

  if (err) return <div className="login-wrap"><div className="login glass"><h1>연결할 수 없어요</h1><p className="bad">{err}</p></div></div>
  if (!d) return <div className="login-wrap"><div className="login glass"><p className="muted">불러오는 중…</p></div></div>

  let host = d.redirect_uri
  try { host = new URL(d.redirect_uri).host } catch {}
  const scopes = (d.scope || '').split(' ').filter(Boolean)
  return (
    <div className="login-wrap">
      <div className="login glass">
        <h1>연결을 허용할까요?</h1>
        <p><b>{d.client?.name || '이름 없는 앱'}</b> 이(가) 내 하루 계정으로 연결하려고 해요.</p>
        <p className="muted">로그인한 계정: {d.user?.email}</p>
        <p className="muted">돌아갈 주소: {host}</p>
        {scopes.length > 0 && <p className="muted">요청 권한: {scopes.join(', ')}</p>}
        <p className="muted">허용하면 이 앱이 내 <b>할 일과 루틴을 읽고, 할 일을 추가·이동·완료</b>할 수 있어요. 일기·가계부·사진은 볼 수 없고, 삭제도 못 해요. 직접 연결을 시작한 게 아니라면 거부하세요.</p>
        <button className="primary" disabled={busy} onClick={() => decide(true)}>허용</button>
        <button className="soft" disabled={busy} onClick={() => decide(false)}>거부</button>
      </div>
    </div>
  )
}
