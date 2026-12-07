import { useId } from 'react'
// 하루의 캐릭터 "퐁이" — 동그란 방울. v(0~6)로 장식이 바뀌어 컬렉션이 된다.
export const TINTS = {
  sky: ['#bfe6fa', '#e8ddfb'], mint: ['#c8f3e4', '#d9f1ff'], lav: ['#e1cffb', '#ffe1f0'], pink: ['#ffd0e4', '#ffe9dc'], sun: ['#ffe9a8', '#ffd0e4'],
}
export default function Puff({ tint = 'sky', v = 0, size = 96, locked = false, className = '' }) {
  const id = useId().replace(/:/g, '')
  const [a, b] = TINTS[tint] || TINTS.sky
  return (
    <svg className={`puff ${locked ? 'locked' : ''} ${className}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <defs><radialGradient id={id} cx=".35" cy=".3" r=".9"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor={a} /><stop offset="1" stopColor={b} /></radialGradient></defs>
      <ellipse cx="60" cy="110" rx="30" ry="5" fill="#6e96cd" opacity=".15" />
      <path d="M60 12C88 12 105 34 105 62c0 27-18 44-45 44S15 89 15 62C15 34 32 12 60 12Z" fill={`url(#${id})`} stroke="#fff" strokeWidth="3" />
      <ellipse cx="42" cy="32" rx="14" ry="8" fill="#fff" opacity=".7" transform="rotate(-25 42 32)" />
      <circle cx="45" cy="63" r="4.5" fill="#27425c" /><circle cx="75" cy="63" r="4.5" fill="#27425c" />
      <circle cx="46.5" cy="61.5" r="1.5" fill="#fff" /><circle cx="76.5" cy="61.5" r="1.5" fill="#fff" />
      <path d="M53 74q7 7 14 0" fill="none" stroke="#27425c" strokeWidth="3" strokeLinecap="round" />
      <circle cx="34" cy="74" r="6" fill="#ff9ec4" opacity=".45" /><circle cx="86" cy="74" r="6" fill="#ff9ec4" opacity=".45" />
      {v === 1 && <g fill="#fff" opacity=".9"><circle cx="30" cy="40" r="3" /><circle cx="92" cy="46" r="2.5" /><circle cx="86" cy="30" r="2" /></g>}
      {v === 2 && <path d="M60 4l3.5 8 8.5.8-6.5 5.7 2 8.4L60 22.5l-7.5 4.4 2-8.4L48 12.8l8.5-.8Z" fill="#ffd66b" />}
      {v === 3 && <g fill="#ff8fb8"><path d="M60 16c-14-10-24 2-14 8l14-3Z" /><path d="M60 16c14-10 24 2 14 8l-14-3Z" /><circle cx="60" cy="19" r="4.5" fill="#ff5f9c" /></g>}
      {v === 4 && <path d="M40 22l5-14 8 8 7-12 7 12 8-8 5 14Z" fill="#ffd66b" stroke="#f0b94a" strokeWidth="2" strokeLinejoin="round" />}
      {v === 5 && <g fill="none" stroke="#27425c" strokeWidth="3"><circle cx="45" cy="63" r="10" /><circle cx="75" cy="63" r="10" /><path d="M55 63h10" /></g>}
      {v === 6 && <g fill="#ffd66b"><path d="M60 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" /><path d="M96 20l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2Z" /><path d="M20 22l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2Z" /></g>}
    </svg>
  )
}
