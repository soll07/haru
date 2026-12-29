import {useState} from 'react'
import {supabase} from './supabase.js'
import Puff from './Puff.jsx'

export default function Login(){
    const [email, setEmail] = useState('')
    const [pwd, setPwd] = useState('')
    const [mode, setMode] = useState('in') // in, up
    const [busy, setBusy] = useState(false)
    const [info, setInfo] = useState('')
    const [err,setErr] = useState('')

    async function submit(e) {
        e.preventDefault()
        setErr('')
        setInfo('')
        setBusy(true)
        const {data, error} = 
        mode === 'in'
            ? await supabase.auth.signInWithPassword({email, password: pwd})
            : await supabase.auth.signUp({email, password: pwd})
        setBusy(false)
        if (error) return setErr(error.message)
        if (mode === 'up' && !data.session) setInfo('가입 완료! 확인 메일을 확인해 주세요.')
    }

    async function forgot() {
        setErr('')
        setInfo('')
        if (!email) return setErr('이메일을 먼저 입력해 주세요')
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin,
        })
        if (error) setErr(error.message)
        else setInfo('재설정 메일을 보냈어요. 메일함을 확인해 주세요.')
    }

    return (
        <div className="login-wrap">
            <form className="login glass" onSubmit={submit}>
                <Puff size={96} />
                <h1>Haru</h1>
                <p className="desc">하루를 기록하고 관리하는 앱</p>
                <p className="muted">{mode === 'in' ? '다시 만나서 반가워요' : '처음이에요? 가입해 볼까요'}</p>
                <input
                    type="email"
                    placeholder="이메일"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="비밀번호 (6자 이상)"
                    value={pwd}
                    onChange={(e) => setPwd(e.target.value)}
                />
                <button className="primary" type="submit" disabled={busy}>
                    {mode === 'in' ? '로그인' : '회원가입'}
                </button>
                <button className="link" type="button" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
                    {mode === 'in'
                        ? '계정이 없으신가요? 회원가입'
                        : '계정이 있으신가요? 로그인'}
                </button>
                <button className="link" type="button" onClick={forgot}>비밀번호를 잊으셨나요?</button>
                {info && <p className="muted">{info}</p>}
                {err && <p className="bad">{err}</p>}
            </form>
        </div>
    )
}