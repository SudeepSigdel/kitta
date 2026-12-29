import React from 'react'
import { isApp } from './lib/native'
import ReactDOM from 'react-dom/client'
import App from './App'
import { afterFirstPrice } from './lib/firstPrice'
import './index.css'

// Fonts arrive after the price; system text shows until then.
afterFirstPrice(() => void import('./fonts'))

// Production only: in development it would cache the dev server's modules.
if (import.meta.env.PROD && !isApp && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
