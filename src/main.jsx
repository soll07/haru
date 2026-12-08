import React from 'react'
import { createRoot } from 'react-dom/client'
// import App from './App.jsx'
import Gate from './gate.jsx'
import './styles.css'

// 첫 화면(로그인 포함)의 테마: 마지막으로 고른 값 → 없으면 기기의 다크 모드 설정을 따름
document.documentElement.dataset.theme =
  localStorage.getItem('haru:theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

createRoot(document.getElementById('root')).render(<Gate />)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})

