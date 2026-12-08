import { useState } from 'react'
import { ymd, uid } from '../util.js'
import { Hero } from '../ui.jsx'

// 규칙 기반 쪼개기 (AI 아님). 키워드로 알맞은 단계 묶음을 고르고, 없으면 기본 단계를 쓴다.
const RULES = [
  [/정리|청소|치우|빨래|설거지|욕실|방/, ['버릴 것부터 봉투에 담기', '제자리 없는 물건을 한곳에 모으기', '바닥·책상 위 비우기', '물건 제자리에 넣기', '쓸고 닦고 마무리하기']],
  [/서류|작성|이력서|보고서|자소서|글|메일|제출|신청/, ['목표와 마감일 적기', '필요한 자료·예전 파일 한곳에 열기', '목차(뼈대)만 먼저 적기', '초안을 거칠게 끝까지 쓰기', '다듬고 오탈자 확인하기', '제출하고 완료 표시하기']],
  [/공부|시험|과제|강의|복습|코딩|문제/, ['오늘 범위 정하기', '책·강의·자료 펼쳐 두기', '25분 타이머 켜고 집중하기', '5분 쉬고 한 번 더', '배운 것 3줄로 정리하기']],
  [/운동|산책|러닝|헬스|스트레칭/, ['운동복·신발 꺼내 두기', '5분만 가볍게 몸 풀기', '정한 운동 하기', '물 마시고 스트레칭하기']],
  [/예약|전화|연락|병원|문의|취소/, ['연락할 곳과 용건 한 줄로 적기', '번호·사이트 찾아 두기', '가능한 시간대 정하기', '연락하기', '결과를 일정에 적어 두기']],
  [/장보|구매|사기|주문|결제/, ['필요한 것 목록 적기', '예산 정하기', '가격·후기 비교하기', '주문하기', '도착 일정 적어 두기']],
]
const DEFAULT = ['필요한 것 한곳에 모으기 (2분)', '가장 쉬운 것 하나만 시작하기 (5분)', '타이머 15분 맞추고 이어서 하기', '잠깐 쉬고 남은 일 적어 보기', '마무리하고 정리하기']
const split = (t) => (RULES.find(([re]) => re.test(t)) || [null, DEFAULT])[1]

export default function First({ data, update, sel }) {
  const [text, setText] = useState('')
  const [title, setTitle] = useState('')
  const [steps, setSteps] = useState([])
  const [added, setAdded] = useState(false)
  const run = (t) => { const v = (t ?? text).trim(); if (!v) return; setText(v); setTitle(v); setSteps(split(v).map((s) => ({ id: uid(), s, on: true }))); setAdded(false) }
  const recent = [...new Set([...data.todos].reverse().map((t) => t.title))].slice(0, 6)
  const addAll = () => {
    const date = ymd()
    update((d) => { steps.filter((x) => x.on).forEach((x, i) => d.todos.push({ id: uid(), title: `${title} · ${x.s}`, date, time: '', cat: '기타', done: false })); return d })
    setAdded(true)
  }
  return (<>
    <Hero tint="pink" title="한 걸음" desc="막막한 일을 적어보세요. 작게 쪼개 드려요." v={1} />
    <section className="glass card">
      <form className="inrow" onSubmit={(e) => { e.preventDefault(); run() }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 방 정리, 서류 작성..." /><button className="primary">쪼개기</button>
      </form>
      {recent.length > 0 && <div className="chiprow">{recent.map((r) => <button key={r} className="tag" onClick={() => run(r)}>{r}</button>)}</div>}
      {steps.length > 0 && <div className="steps">
        <div className="card-head"><b>{title}</b><small className="muted">체크한 단계만 오늘 할 일로 추가돼요</small></div>
        <ol>{steps.map((x, i) => <li key={x.id} className="glass-li"><label><input type="checkbox" checked={x.on} onChange={() => setSteps(steps.map((y) => (y.id === x.id ? { ...y, on: !y.on } : y)))} /><span><em>{i + 1}</em>{x.s}</span></label></li>)}</ol>
        <div className="inrow end"><button className="primary" disabled={added} onClick={addAll}>{added ? '오늘 할 일에 넣었어요 ✓' : '오늘 할 일로 추가'}</button></div>
        <p className="muted note">키워드로 단계를 나눠 주는 간단한 방식이에요. 맞지 않으면 체크를 빼서 쓰세요.</p>
      </div>}
    </section>
  </>)
}
