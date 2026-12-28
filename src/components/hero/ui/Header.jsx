import { useState } from 'react'
import { Share2 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useScrollState } from '../ScrollContext'
import wordmark from '../../../assets/wordmark.svg'
import { ANIMATION_TIMING, FOOTER_CONFIG } from '../../../config/hero.config'

const fadeDown = {
  hidden: { opacity: 0, y: -14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { 
      duration: ANIMATION_TIMING.duration, 
      ease: [0.25, 0.1, 0.25, 1], 
      delay: ANIMATION_TIMING.textDelay 
    },
  },
}

export default function Header({ isLoaded = false, isFooter = false }) {
  const { isContactOpen: contactOpen = false, setContactOpen = () => {}, isPrivacyOpen = false, setPrivacyOpen = () => {} } = useScrollState() || {}
  // Any overlay (contact or privacy) turns the button into "Close" and lightens the header
  const isOverlayOpen = contactOpen || isPrivacyOpen
  // On the footer screen the whole header is hidden and only fades in for an overlay's Close button
  // (see OverlayUI). The tagline and share icon stay hidden there, otherwise they'd flash while the
  // header fades in and they fade out. Likewise the button label swaps instantly on opening, and keeps
  // saying "Close" while the header fades back out.
  const hideExtras = isOverlayOpen || isFooter
  const [showClose, setShowClose] = useState(isOverlayOpen)
  const nextShowClose = isOverlayOpen || (isFooter && showClose)
  if (nextShowClose !== showClose) setShowClose(nextShowClose)
  const toggleOverlay = () => {
    if (isOverlayOpen) { setContactOpen(false); setPrivacyOpen(false) } else setContactOpen(true)
  }
  return (
    <motion.header
      initial="hidden"
      animate={isLoaded ? "visible" : "hidden"}
      className="w-full flex items-center justify-between pb-4 sm:pb-2 pointer-events-auto"
    >
      {/* ── Brand Logo & Title ── */}
      <motion.div custom={0} variants={fadeDown} className="flex items-center gap-4 sm:gap-5">
        <img
          src={wordmark}
          alt="Nodamic Logo"
          className="h-5 sm:h-6 dt:h-[max(1.5rem,calc(24*var(--t)))] brightness-0 invert select-none object-contain -translate-y-[1.5px]"
        />
        <div className={`hidden dt:block transition-opacity duration-500 ${hideExtras ? 'opacity-0 pointer-events-none' : 'opacity-100'} w-[2px] h-4 sm:h-7 dt:h-[max(1.75rem,calc(28*var(--t)))] bg-white/30`} />

        <span
          className={`hidden dt:inline-block transition-opacity duration-500 ${hideExtras ? 'opacity-0 pointer-events-none' : 'opacity-100'} font-outfit text-base sm:text-lg dt:text-[max(1.125rem,calc(18*var(--t)))] font-light tracking-wide text-white/50 select-none leading-none pt-[0.1em]`}
          style={{ letterSpacing: '0.04em' }}
        >
          Hardware Innovation Startup
        </span>
      </motion.div>

      {/* ── Navigation Actions ── */}
      <motion.div custom={1} variants={fadeDown} className="flex items-center gap-1 sm:gap-3">
        <button
          id="share-btn"
          tabIndex={isOverlayOpen ? -1 : undefined}
          aria-hidden={isOverlayOpen || undefined}
          className={`flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 text-white/70 hover:text-white transition-[color,opacity] duration-500 bg-transparent border-transparent ${hideExtras ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
          aria-label="Share"
          onClick={() => {
            if (navigator.share) {
              // Title matches the page title (browser tab, search results); text is the same company
              // sentence shown in the footer. .catch: dismissing the share sheet rejects the promise.
              navigator.share({
                title: document.title,
                text: FOOTER_CONFIG.blurb,
                url: window.location.href,
              }).catch(() => {})
            } else {
              navigator.clipboard?.writeText(window.location.href)
            }
          }}
        >
          <Share2 size={20} strokeWidth={1.8} />
        </button>
        <button
          id="discover-btn"
          type="button"
          aria-expanded={isOverlayOpen}
          aria-haspopup="dialog"
          onClick={toggleOverlay}
          className="pill-btn !border-2 !border-white/40 !text-white/70 hover:!border-white/70 hover:!text-white !gap-0 justify-center !text-sm sm:!text-lg dt:!text-[max(1.125rem,calc(18*var(--t)))] !px-5 sm:!px-7 dt:!px-[max(1.75rem,calc(28*var(--t)))] !py-2 sm:!py-2.5 dt:!py-[max(0.625rem,calc(10*var(--t)))] !tracking-[0.04em] !font-light relative"
        >
          {/* "Contact Us" ↔ "Close" cross-fade; the invisible copy keeps the pill at its widest width */}
          <span className="leading-none translate-y-[1px] pl-[0.04em] invisible" aria-hidden="true">Contact Us</span>
          <AnimatePresence initial={false} mode="wait">
            <motion.span
              key={showClose ? 'close' : 'contact'}
              className="absolute inset-0 flex items-center justify-center leading-none translate-y-[1px] pl-[0.04em]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: isFooter ? 0 : 0.25 }}
            >
              {showClose ? 'Close' : 'Contact Us'}
            </motion.span>
          </AnimatePresence>
        </button>
      </motion.div>
    </motion.header>
  )
}
