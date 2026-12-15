import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'

const ScrollContext = createContext()

export function useScrollState() {
  return useContext(ScrollContext)
}

export function ScrollProvider({ children, totalScreens = 2 }) {
  const [activeScreen, setActiveScreen] = useState(0)
  const [direction, setDirection] = useState('down')
  // Contact overlay: sits on top of whichever screen is active; screen navigation pauses while open
  const [isContactOpen, setContactOpen] = useState(false)
  // Privacy policy overlay (opened from the footer); behaves like the contact overlay
  const [isPrivacyOpen, setPrivacyOpen] = useState(false)
  const activeScreenRef = useRef(0)
  const isContactOpenRef = useRef(false)
  
  useEffect(() => {
    activeScreenRef.current = activeScreen
  }, [activeScreen])

  useEffect(() => {
    isContactOpenRef.current = isContactOpen || isPrivacyOpen
  }, [isContactOpen, isPrivacyOpen])

  useEffect(() => {
    let lastTime = 0
    let currentDebounce = 800
    let touchStartY = 0

    const processScroll = (dir) => {
      if (isContactOpenRef.current) return
      const now = Date.now()
      if (now - lastTime < currentDebounce) return
      
      const current = activeScreenRef.current
      let next = current
      
      if (dir === 'down' && current < totalScreens - 1) next = current + 1
      if (dir === 'up' && current > 0) next = current - 1
      
      if (next !== current) {
        // Lock scrolling for the exact duration of the transition animation
        if ((current === 1 && next === 2) || (current === 2 && next === 1)) {
          currentDebounce = 2000 // Wait for the full 360 spin
        } else {
          currentDebounce = 1000 // Standard snappy transition lock
        }
        
        setDirection(dir)
        setActiveScreen(next)
        lastTime = now
      }
    }

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) > 20) { // threshold to ignore tiny trackpad jitters
        processScroll(e.deltaY > 0 ? 'down' : 'up')
      }
    }

    const onTouchStart = (e) => {
      touchStartY = e.touches[0].clientY
    }

    const onTouchMove = (e) => {
      const touchEndY = e.touches[0].clientY
      const diff = touchStartY - touchEndY
      
      if (Math.abs(diff) > 50) { // Swipe threshold
        processScroll(diff > 0 ? 'down' : 'up')
      }
    }

    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })

    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
    }
  }, [totalScreens])

  return (
    <ScrollContext.Provider value={{ activeScreen, setActiveScreen, direction, isContactOpen, setContactOpen, isPrivacyOpen, setPrivacyOpen }}>
      {children}
    </ScrollContext.Provider>
  )
}
