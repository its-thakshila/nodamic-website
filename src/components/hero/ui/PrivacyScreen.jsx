import { useEffect, memo } from 'react'
import { motion } from 'framer-motion'
import { PRIVACY_POLICY, ANIMATION_TIMING } from '../../../config/hero.config'

/*
 * Privacy policy overlay, opened from the footer's copyright line. Same behaviour as the contact
 * overlay: the screen underneath fades out, the header's button reads "Close", Esc closes.
 * The text column scrolls on its own when it's taller than the screen.
 */

const ease = [0.16, 1, 0.3, 1]
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: ANIMATION_TIMING.duration, ease, delay: 0.15 + i * 0.06 } }),
  exit: { opacity: 0, transition: { duration: 0.3 } },
}

export default memo(function PrivacyScreen({ onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-title"
      className="absolute inset-0 z-40 pointer-events-auto overflow-y-auto overscroll-contain
                 px-6 sm:px-12 md:px-16 dt:px-[max(4rem,calc(64*var(--t)))]
                 pt-[max(6rem,13svh)] pb-[max(3rem,8svh)] dt:pt-[max(7rem,calc(150*var(--t)))] dt:pb-[max(3rem,calc(80*var(--t)))]"
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <div className="mx-auto w-full max-w-[640px] tp:max-w-[78vw] dt:max-w-[max(40rem,calc(820*var(--t)))]">
        <motion.h2
          id="privacy-title"
          custom={0}
          variants={fadeUp}
          className="font-outfit font-[400] text-white leading-[1]
                     text-[min(clamp(2.5rem,13vw,3.8rem),7.5svh)] sm:text-[clamp(3rem,9vw,4.5rem)]
                     tp:text-[min(11vw,7.5svh)] dt:text-[min(max(clamp(3.4rem,5.5vw,5.95rem),calc(112*var(--t))),10svh)]"
          style={{ letterSpacing: '-0.035em' }}
        >
          {PRIVACY_POLICY.title}
        </motion.h2>
        <motion.p
          custom={1}
          variants={fadeUp}
          className="mt-3 dt:mt-[max(0.75rem,calc(16*var(--t)))] font-outfit font-[300] text-white/50
                     text-[0.95rem] tp:text-[min(2.1vw,1.55svh)] dt:text-[max(0.9rem,calc(18*var(--t)))]"
        >
          {PRIVACY_POLICY.updated}
        </motion.p>

        <div className="mt-8 tp:mt-[5svh] dt:mt-[max(2rem,calc(56*var(--t)))] flex flex-col gap-6 tp:gap-[3.5svh] dt:gap-[max(1.5rem,calc(36*var(--t)))]">
          {PRIVACY_POLICY.sections.map((sec, i) => (
            <motion.section key={sec.heading} custom={2 + i} variants={fadeUp}>
              <h3 className="font-outfit font-[400] text-white
                             text-[1.15rem] tp:text-[min(2.8vw,2.1svh)] dt:text-[max(1.1rem,calc(26*var(--t)))]">
                {sec.heading}
              </h3>
              <p className="mt-1.5 dt:mt-[max(0.4rem,calc(10*var(--t)))] font-outfit font-[300] text-white/70 leading-[1.5]
                            text-[1rem] tp:text-[min(2.3vw,1.7svh)] dt:text-[max(1rem,calc(20*var(--t)))]">
                {sec.body}
              </p>
            </motion.section>
          ))}
        </div>
      </div>
    </motion.div>
  )
})
