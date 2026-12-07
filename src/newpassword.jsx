import { useState } from 'react'
import { supabase } from './supabase.js'

export default function NewPassword({ onDone }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) setErr(error.message)
    else onDone()
  }

  return (
    <div className="login-wrap">
      <form className="login glass" onSubmit={submit}>
        <h1>새 비밀번호</h1>
        <p className="muted">앞으로 쓸 비밀번호를 정해 주세요</p>
        <input type="password" required minLength={6} placeholder="새 비밀번호 (6자 이상)"
          value={pw} onChange={(e) => setPw(e.target.value)} />
        <button className="primary" type="submit" disabled={busy}>변경하기</button>
        {err && <p className="bad">{err}</p>}
      </form>
    </div>
  )
}