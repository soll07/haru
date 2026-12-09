import { Fragment, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { useStore } from './store.js'
import { useReminders, askNotif, notifState } from './notify.js'
import { pushSupported, pushReason, pushOn, enablePush, disablePush } from './push.js'
import { allPhotos, putPhoto, migrateLocalPhotos } from './photos.js'
import { ymd } from './util.js'
import Puff from './Puff.jsx'
import { Modal } from './ui.jsx'
import CalendarPage from './pages/Calendar.jsx'
import Todos from './pages/Todos.jsx'
import Routine from './pages/Routine.jsx'
import Diary from './pages/Diary.jsx'
import Memo from './pages/Memo.jsx'
import Stats from './pages/Stats.jsx'
import First from './pages/First.jsx'
import Vault from './pages/Vault.jsx'
import Drawer from './pages/Drawer.jsx'
import Ledger from './pages/Ledger.jsx'

const NAV = [['cal', '캘린더', '📅'], ['todo', '할 일 목록', '✅'], ['routine', '루틴', '🔁'], ['diary', '하루 일기', '📖'], ['memo', '거품 메모', '💭'], ['first', '한 걸음', '🚩'], ['vault', '보관함', '📦'], ['drawer', '조개 서랍', '🐚'], ['ledger', '가계부', '💰'], ['stats', '달성 기록', '🏆']]
const MORE = ['first', 'vault', 'drawer', 'ledger', 'stats'] // 사이드바에서 "더보기"로 접히는 항목
const SHEET = ['memo', ...MORE] // 모바일 하단 탭에 안 들어가는 항목

export default function App() {
  const [data, update, setData, loading, sync, retry] = useStore()
  const [page, setPage] = useState(() => (NAV.some((n) => n[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'cal'))
  const [sel, setSel] = useState(ymd())
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState(null)
  const [more, setMore] = useState(() => MORE.includes(location.hash.slice(1)))
  const go = (k) => { setPage(k); setModal(null); history.replaceState(null, '', '#' + k) }
  useReminders(data)
  useEffect(() => { migrateLocalPhotos() }, [])
  // 저녁 모드 적용 + 마지막 선택을 기기에 기억 (로그인 화면이 같은 테마로 뜨게). 불러오는 중에는 건드리지 않음
  useEffect(() => {
    if (loading) return
    const t = data.settings.dark ? 'dark' : 'light'
    document.documentElement.dataset.theme = t
    localStorage.setItem('haru:theme', t)
  }, [data.settings.dark, loading])
  const search = (v) => { setQuery(v); if (v && page !== 'cal' && page !== 'todo') go('todo') }
  if (loading) return <div style={{ padding: 40 }}>불러오는 중…</div>
  const syncEl = (
    <div className={`sync ${sync}`} onClick={sync === 'error' ? retry : undefined} role="status">
            <i className="dot" /><em>{{ saved: '서버와 맞춰졌어요', saving: '저장 중…', error: '저장 실패 · 눌러서 다시 시도' }[sync]}</em>
          </div>
  )
  return (
    <div className="shell">
      <aside className="side glass">
        <div className="logo"><Puff size={38} /><div><b>하루</b><small>All day, your day</small></div></div>
        <div className="search"><span>🔍</span><input value={query} onChange={(e) => search(e.target.value)} placeholder="할 일 검색" /></div>
        <nav>
          {NAV.filter((n) => !MORE.includes(n[0]) || more).map(([k, n, e], i) => (
            <Fragment key={k}><button className={`${page === k ? 'on' : ''} ${SHEET.includes(k) ? 'sheet-only' : ''}`} onClick={() => go(k)}><span>{e}</span><em>{n}</em>{k === 'memo' && data.memos.length > 0 && <i className="count">{data.memos.length}</i>}</button>
            {k === 'memo' && <button className="morebtn" onClick={() => setMore(!more)}><em>{more ? '접기 ⌃' : '더보기 ⌄'}</em></button>}</Fragment>
          ))}
          <button className="sheetbtn" onClick={() => setModal('sheet')}><span>⋯</span><em>더보기</em></button>
        </nav>
        <div className="side-foot">
          <button className="soft" onClick={() => setModal('backup')}>💾 <em>백업 · 복원</em></button>
          <button className="soft" onClick={() => setModal('settings')}>⚙️ <em>설정</em></button>
          {syncEl}
        </div>
      </aside>
      <main className="content">
        <div className="topbar">{syncEl}<button className="gearbtn" onClick={() => setModal('settings')} aria-label="설정"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg></button></div>
        {page === 'cal' && <CalendarPage data={data} update={update} sel={sel} setSel={setSel} query={query} />}
        {page === 'todo' && <Todos data={data} update={update} query={query} />}
        {page === 'routine' && <Routine data={data} update={update} />}
        {page === 'diary' && <Diary data={data} update={update} />}
        {page === 'memo' && <Memo data={data} update={update} />}
        {page === 'first' && <First data={data} update={update} />}
        {page === 'vault' && <Vault data={data} update={update} />}
        {page === 'drawer' && <Drawer data={data} update={update} />}
        {page === 'ledger' && <Ledger data={data} update={update} />}
        {page === 'stats' && <Stats data={data} update={update} />}
      </main>
      {modal === 'sheet' && <Modal title="더보기" onClose={() => setModal(null)}><div className="sheet">{NAV.filter((n) => SHEET.includes(n[0])).map(([k, n, e]) => <button key={k} className={page === k ? 'on' : ''} onClick={() => go(k)}><span>{e}</span>{n}</button>)}<button onClick={() => setModal('settings')}><span>⚙️</span>설정</button><button onClick={() => setModal('backup')}><span>💾</span>백업 · 복원</button></div></Modal>}
      {modal === 'settings' && <Settings data={data} update={update} onClose={() => setModal(null)} />}
      {modal === 'backup' && <Backup data={data} setData={setData} onClose={() => setModal(null)} />}
    </div>
  )
}

function Settings({ data, update, onClose }) {
  const [n, setN] = useState(notifState())
  const [push, setPush] = useState(null) // null=확인 중, true/false
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (pushSupported()) pushOn().then(setPush) }, [])
  const togglePush = async () => { setBusy(true); try { if (push) { await disablePush(); setPush(false) } else { setPush(await enablePush()); setN(notifState()) } } finally { setBusy(false) } }
  return <Modal title="설정" onClose={onClose}>
    <label className="setrow"><span>🌙 저녁 모드</span><span className="sw"><input type="checkbox" checked={data.settings.dark} onChange={() => update((d) => { d.settings.dark = !d.settings.dark; return d })} /><i /></span></label>
    {!pushSupported() && <div className="setrow"><span>🔔 알림 <small className="muted">(앱이 열려 있을 때)</small></span>
      {n === 'granted' ? <small>켜짐</small> : n === 'unsupported' ? <small>지원 안 함</small> : <button className="primary" onClick={async () => setN(await askNotif())}>켜기</button>}</div>}
    <div className="setrow"><span>📲 푸시 알림 <small className="muted">(앱이 닫혀 있어도)</small></span>
      {pushSupported()
        ? <button className={push ? 'soft' : 'primary'} disabled={busy || push === null} onClick={togglePush}>{push ? '끄기' : '켜기'}</button>
        : <small className="muted">{pushReason() === 'key' ? '설정 필요 (배포 변수)' : '홈 화면에 추가한 앱에서 켤 수 있어요'}</small>}</div>
    <div className="setrow"><span>☀️ 아침 요약 <small className="muted">(푸시)</small></span>
      <span className="morning">{data.settings.morning && <input type="time" value={data.settings.morning} onChange={(e) => update((d) => { d.settings.morning = e.target.value || '08:00'; return d })} />}
        <span className="sw"><input type="checkbox" checked={!!data.settings.morning} onChange={() => update((d) => { d.settings.morning = d.settings.morning ? '' : '08:00'; return d })} /><i /></span></span></div>
    <button className="btn logout" onClick={() => supabase.auth.signOut()}>로그아웃</button>
  </Modal>
}

function Backup({ data, setData, onClose }) {
  const ref = useRef(); const [msg, setMsg] = useState('')
  const out = async () => {
    const photos = await allPhotos()
    const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'haru', data, photos })], { type: 'application/json' }))
    Object.assign(document.createElement('a'), { href: url, download: `haru-backup-${ymd()}.json` }).click()
    setMsg('저장했어요. 다운로드 폴더를 확인해 보세요.')
  }
  const inn = async (e) => {
    const f = e.target.files[0]; if (!f) return
    try {
      const j = JSON.parse(await f.text()); if (j.app !== 'haru') throw 0
      setData(j.data)
      for (const [d, u] of Object.entries(j.photos || {})) await putPhoto(d, await (await fetch(u)).blob())
      setMsg('복원했어요.')
    } catch { setMsg('하루 백업 파일이 아니에요.') }
  }
  return <Modal title="백업 · 복원" onClose={onClose}>
    <p className="muted">기록은 이 브라우저에만 저장돼요. 파일로 저장해 두면 기기를 옮기거나 브라우저를 지워도 되살릴 수 있어요. (사진 포함)</p>
    <div className="inrow"><button className="primary" onClick={out}>파일로 저장</button><button className="soft" onClick={() => ref.current.click()}>파일에서 복원</button><input ref={ref} type="file" accept=".json" hidden onChange={inn} /></div>
    {msg && <p>{msg}</p>}
  </Modal>
}
