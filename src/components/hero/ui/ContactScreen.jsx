import { useEffect, useRef, useState, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { CONTACT_CONFIG, ANIMATION_TIMING } from '../../../config/hero.config'
import { sendContactMessage } from '../../../lib/sendContactMessage'

/*
 * Contact overlay — opened by the header's "Contact Us" button on top of whichever screen is active.
 * Desktop (dt): form on the left, heading + text on the right (per the design mockup).
 * Phones / tablets: heading + text on top, form below.
 * Sizes follow the shared type scale (--t, see index.css) so it matches the Stories/Team screens.
 */

const ease = [0.16, 1, 0.3, 1]
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: ANIMATION_TIMING.duration, ease, delay: 0.15 + i * 0.08 } }),
  exit: { opacity: 0, transition: { duration: 0.3 } },
}

const fieldClass = `
  contact-field w-full rounded-[14px] border border-white/35 bg-white/[0.03] text-white placeholder:text-white/55
  font-outfit font-[300] outline-none transition-colors duration-300
  hover:border-white/55 focus:border-white/80 focus:bg-white/[0.06]
  text-base tp:text-[min(2.4vw,1.8svh)] dt:text-[max(1rem,calc(18*var(--t)))]
  px-4 py-3 tp:px-[2.4vw] tp:py-[1.8vw] dt:px-[max(1rem,calc(20*var(--t)))] dt:py-[max(0.75rem,calc(14*var(--t)))]
`

export default memo(function ContactScreen({ onClose }) {
  const firstFieldRef = useRef(null)
  const dialogRef = useRef(null)
  const [status, setStatus] = useState('idle') // idle | sending | sent | error
  const [errorText, setErrorText] = useState('')

  // Focus the first field once the panel has faded in; Esc closes
  useEffect(() => {
    const t = setTimeout(() => firstFieldRef.current?.focus({ preventScroll: true }), 450)
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey) }
  }, [onClose])

  // After a successful send: the form and text fade out, a thank-you note shows briefly, then the
  // whole overlay closes and the previous screen fades back in.
  useEffect(() => {
    if (status !== 'sent') return
    const t = setTimeout(onClose, 2600)
    return () => clearTimeout(t)
  }, [status, onClose])

  const handleSubmit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))
    if (data.website) return // honeypot: bots fill hidden fields
    setStatus('sending')
    setErrorText('')
    try {
      await sendContactMessage({ name: data.name.trim(), email: data.email.trim(), message: data.message.trim() })
      setStatus('sent')
      form.reset()
    } catch (err) {
      setStatus('error')
      setErrorText(err.message)
    }
  }

  const buttonText = status === 'sending' ? 'Sending…' : CONTACT_CONFIG.submitText

  return (
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-title"
      className="absolute inset-0 z-40 pointer-events-auto flex items-center justify-center
                 px-6 sm:px-12 md:px-16 dt:px-[max(4rem,calc(64*var(--t)))]
                 pt-[max(5.5rem,12svh)] pb-[max(2rem,6svh)] dt:pt-[max(6rem,calc(130*var(--t)))] dt:pb-[min(max(1.5rem,calc(48*var(--t))),3svh)]"
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <AnimatePresence mode="wait">
      {status !== 'sent' ? (
      /* Centered stack on every size, like the Stories and Team screens: heading and text on top,
         form below */
      <motion.div key="form" initial="hidden" animate="visible" exit={{ opacity: 0, transition: { duration: 0.35 } }}
                      className="w-full flex flex-col items-center text-center
                                 gap-[clamp(1.5rem,4svh,2.75rem)] tp:gap-[4.5svh] dt:gap-[max(1.75rem,min(calc(48*var(--t)),4.5svh))]">

        {/* ── Heading + text ── */}
        <div className="flex flex-col items-center max-w-[560px] tp:max-w-[80vw] dt:max-w-none">
          <motion.h2
            id="contact-title"
            custom={0}
            variants={fadeUp}
            className="font-outfit font-[400] text-white leading-[1] mb-[max(1.5svh,0.75rem)] dt:mb-[max(1.25rem,calc(28*var(--t)))]
                       text-[min(clamp(2.5rem,13vw,3.8rem),7.5svh)]
                       sm:text-[clamp(3rem,9vw,4.5rem)]
                       tp:text-[min(11vw,7.5svh)]
                       dt:text-[min(max(clamp(3.4rem,5.5vw,5.95rem),calc(112*var(--t))),10svh)]"
            style={{ letterSpacing: '-0.035em' }}
          >
            {CONTACT_CONFIG.title}
          </motion.h2>
          <motion.p
            custom={0.5}
            variants={fadeUp}
            className="font-outfit font-light text-white/75 leading-[1.3]
                       text-[min(clamp(1rem,5vw,1.2rem),2.4svh)]
                       sm:text-[1.15rem] md:text-[1.3rem]
                       tp:text-[min(3.3vw,2.4svh)]
                       dt:text-[max(clamp(1.125rem,1.8vw,1.7rem),calc(30.4*var(--t)))]
                       "
          >
            {/* One sentence per line from small tablets up; phones wrap naturally (a forced break there
                leaves a single orphaned word on its own line) */}
            {CONTACT_CONFIG.body.split('\n').map((line, i) => (
              <span key={i}>
                {i > 0 && <><span className="sm:hidden"> </span><br className="hidden sm:inline" /></>}
                {line}
              </span>
            ))}
          </motion.p>
        </div>
        {/* ── Form ── */}
        <motion.form
          custom={1}
          variants={fadeUp}
          onSubmit={handleSubmit}
          className="w-full max-w-[560px] tp:max-w-[70vw] dt:max-w-none dt:w-[max(24rem,calc(560*var(--t)))] text-left flex flex-col gap-3 dt:gap-[max(0.75rem,calc(14*var(--t)))]"
          noValidate={false}
        >
          <label className="sr-only" htmlFor="contact-name">Your name</label>
          <input ref={firstFieldRef} id="contact-name" name="name" type="text" required autoComplete="name"
                 placeholder={CONTACT_CONFIG.placeholders.name} className={fieldClass} />

          <label className="sr-only" htmlFor="contact-email">Your email</label>
          <input id="contact-email" name="email" type="email" required autoComplete="email"
                 placeholder={CONTACT_CONFIG.placeholders.email} className={fieldClass} />

          <label className="sr-only" htmlFor="contact-message">Your message</label>
          <textarea id="contact-message" name="message" required rows={5}
                    placeholder={CONTACT_CONFIG.placeholders.message}
                    className={`${fieldClass} resize-none h-[clamp(6.5rem,16svh,10rem)] tp:h-[15svh] dt:h-[max(6rem,min(calc(200*var(--t)),16svh))]`} />

          {/* Honeypot — hidden from people, tempting to bots */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
                 className="absolute -left-[9999px] w-px h-px opacity-0" />

          <button
            type="submit"
            disabled={status === 'sending'}
            className="mt-1 dt:mt-[max(0.25rem,calc(8*var(--t)))] w-full rounded-[14px] bg-white text-[#0a0a0a] font-outfit font-[500]
                       text-base tp:text-[min(2.4vw,1.8svh)] dt:text-[max(1rem,calc(18*var(--t)))]
                       py-3 tp:py-[2vw] dt:py-[max(0.75rem,calc(16*var(--t)))]
                       transition-all duration-300 hover:bg-white/85 disabled:cursor-default
                       disabled:hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            {buttonText}
          </button>

          <p role="status" aria-live="polite" className="min-h-[1.25em] font-outfit font-[300] text-sm dt:text-[max(0.875rem,calc(16*var(--t)))] text-white/60">
            {status === 'error' ? errorText : ''}
          </p>
        </motion.form>

      </motion.div>
      ) : (
        /* Thank-you note, centered on the screen */
        <motion.div
          key="thanks"
          role="status"
          aria-live="polite"
          className="text-center flex flex-col items-center"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.6, ease } }}
          exit={{ opacity: 0, transition: { duration: 0.3 } }}
        >
          <p className="font-outfit font-[400] text-white leading-[1.05]
                        text-[min(clamp(2rem,9vw,2.8rem),6svh)] sm:text-[clamp(2.4rem,7vw,3.4rem)]
                        tp:text-[min(7vw,5svh)] dt:text-[max(clamp(2.5rem,4vw,4.25rem),calc(80*var(--t)))]"
             style={{ letterSpacing: '-0.03em' }}>
            {CONTACT_CONFIG.thanksTitle}
          </p>
          <p className="mt-[max(1svh,0.6rem)] dt:mt-[max(0.9rem,calc(20*var(--t)))] font-outfit font-light text-white/75
                        text-[min(clamp(1rem,5vw,1.2rem),2.4svh)] sm:text-[1.15rem] md:text-[1.3rem]
                        tp:text-[min(3.3vw,2.4svh)] dt:text-[max(clamp(1.125rem,1.8vw,1.7rem),calc(30.4*var(--t)))]">
            {CONTACT_CONFIG.thanksBody}
          </p>
        </motion.div>
      )}
      </AnimatePresence>
    </motion.div>
  )
})
