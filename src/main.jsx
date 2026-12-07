import React from 'react'
import { createRoot } from 'react-dom/client'
// import App from './App.jsx'
import Gate from './gate.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(<Gate />)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {})

