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

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
