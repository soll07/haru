import { useState } from 'react'
import { createPortal } from 'react-dom'
import { CATS } from './data.js'

// 할 일 수정 창: 제목 · 분류 · 날짜 · 시간 고치기, 삭제
export default function TodoEdit({ todo, update, onClose }) {
  const [title, setTitle] = useState(todo.title)
  const [cat, setCat] = useState(todo.cat || '기타')
  const [date, setDate] = useState(todo.date)
  const [time, setTime] = useState(todo.time || '')
  const save = (e) => {
    e.preventDefault()
    if (!title.trim() || !date) return
    update((d) => { const t = d.todos.find((v) => v.id === todo.id); if (t) Object.assign(t, { title: title.trim(), cat, date, time }); return d })
    onClose()
  }
  const del = () => {
    if (!window.confirm('이 할 일을 삭제할까요?')) return
    update((d) => { d.todos = d.todos.filter((v) => v.id !== todo.id); return d })
    onClose()
  }
  // 패널(유리 효과) 안에 그리면 position:fixed가 패널 기준이 돼서 팝업이 안 뜨므로, 화면 맨 위(body)에 그려요
  return createPortal(
    <div className="modal-bg" onClick={onClose}>
      <div className="modal todo-modal" role="dialog" aria-label="할 일 수정" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><b>할 일 수정</b><button className="x" onClick={onClose} aria-label="닫기">✕</button></div>
        <form className="todo-edit" onSubmit={save}>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="할 일 이름" autoFocus maxLength={200} />
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="분류">{CATS.map((c) => <option key={c.k}>{c.k}</option>)}</select>
          <div className="when"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required aria-label="날짜" /><input type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="시간 (선택)" /></div>
          <div className="todo-actions"><button type="button" className="soft danger" onClick={del}>삭제</button><span><button type="button" className="soft" onClick={onClose}>취소</button><button className="primary">저장</button></span></div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
