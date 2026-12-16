import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Self-hosted Outfit (latin subset, only the weights the site uses) — served from our own
// origin, so the browser doesn't have to connect to Google's font servers first.
import '@fontsource/outfit/latin-300.css'
import '@fontsource/outfit/latin-400.css'
import '@fontsource/outfit/latin-500.css'
import './index.css'
import App from './App.jsx'

// Prevent pinch-to-zoom on touch devices (iOS Safari ignores user-scalable=no in some versions)
document.addEventListener('touchmove', (e) => {
  if (e.touches.length > 1) e.preventDefault()
}, { passive: false })

// Extra iOS Safari fallback: gesturestart fires on two-finger gestures before touchmove
document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false })
document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false })

// How far the HTML loader in index.html got (0–100) before React replaces it, so the real loader
// (LoadingScreen) continues the fill from there instead of jumping back to empty
const bootLiquid = document.querySelector('.boot-liquid')
if (bootLiquid) {
  const width = bootLiquid.getBoundingClientRect().width
  const x = new DOMMatrixReadOnly(getComputedStyle(bootLiquid).transform).m41
  if (width > 0) window.__bootFill = Math.max(0, Math.min(40, 100 + (x / width) * 100))
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
