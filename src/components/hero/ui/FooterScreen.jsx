import { memo } from 'react'
import { motion } from 'framer-motion'
import { ArrowUpRight, Mail, Globe } from 'lucide-react'
import wordmark from '../../../assets/wordmark.svg'
import { GitHubIcon } from './GitHubIcon'
import { LinkedInIcon } from './LinkedInIcon'
import { XIcon, InstagramIcon, YouTubeIcon, FacebookIcon, TikTokIcon } from './SocialIcons'
import { FOOTER_CONFIG, ANIMATION_TIMING } from '../../../config/hero.config'
import { useScrollState } from '../ScrollContext'

/*
 * Footer: the last screen. Blurb, links and calls to action sit straight on the dark background (no
 * card, like every other screen), above a thin divider and the copyright line. An oversized "nodamic"
 * wordmark runs along the bottom, cut off by the screen's bottom and right edges.
 * The header is hidden on this screen (see OverlayUI).
 * Sizes use the shared desktop units (--t, see index.css) and the tp/base scales on tablets/phones.
 */

const ease = [0.16, 1, 0.3, 1]
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: ANIMATION_TIMING.duration, ease, delay: 0.1 + i * 0.08 } }),
  exit: { opacity: 0, transition: { duration: 0.3 } },
}

const SOCIAL_ICONS = {
  linkedin: LinkedInIcon, x: XIcon, instagram: InstagramIcon, youtube: YouTubeIcon, facebook: FacebookIcon,
  tiktok: TikTokIcon, github: GitHubIcon, email: Mail, web: Globe,
}

const labelClass = `font-outfit font-[400] text-white
  text-[1rem] tp:text-[min(2.3vw,1.7svh)] dt:text-[max(1rem,calc(20*var(--t)))]
  mb-3 dt:mb-[max(0.75rem,calc(16*var(--t)))]`
const linkClass = `font-outfit font-[300] text-white/55 hover:text-white transition-colors duration-300 text-left
  text-[0.95rem] tp:text-[min(2.1vw,1.55svh)] dt:text-[max(0.9rem,calc(18*var(--t)))]`

export default memo(function FooterScreen() {
  const { setActiveScreen, setContactOpen = () => {}, setPrivacyOpen = () => {} } = useScrollState() || {}
  const { blurb, explore, socials, ctas, copyright } = FOOTER_CONFIG
  const year = new Date().getFullYear()

  return (
    <motion.div
      className="absolute inset-0 flex flex-col
                 px-6 sm:px-12 md:px-16 dt:px-[max(4rem,calc(64*var(--t)))]
                 pt-[max(2.5rem,7svh)] tp:pt-[8svh] dt:pt-[max(4rem,calc(120*var(--t)))]"
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      <motion.div custom={0} variants={fadeUp} className="relative z-10 w-full pointer-events-auto">
        <div className="flex flex-col gap-8 tp:gap-[5svh]
                        dt:grid dt:grid-cols-12 dt:gap-x-[clamp(2rem,3.1vw,3rem)] dt:gap-y-0">

          {/* Blurb */}
          <p className="dt:col-span-4 font-outfit font-[400] text-white leading-[1.25]
                        text-[min(clamp(1.15rem,5.4vw,1.35rem),2.7svh)] tp:text-[min(3.4vw,2.5svh)]
                        dt:text-[max(clamp(1.125rem,1.8vw,1.7rem),calc(30.4*var(--t)))]">
            {blurb}
          </p>

          <div className="grid grid-cols-2 gap-6 dt:contents">
            {/* Explore */}
            <nav aria-label="Explore" className="dt:col-start-6 dt:col-span-2 flex flex-col">
              <h3 className={labelClass}>Explore</h3>
              <ul className="flex flex-col gap-2 dt:gap-[max(0.5rem,calc(10*var(--t)))]">
                {explore.map((item) => (
                  <li key={item.label}>
                    <button type="button" className={linkClass} onClick={() => setActiveScreen?.(item.screen)}>
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>

            {/* Follow Us (hidden until company accounts are configured) */}
            {socials.length > 0 && (
              <div className="dt:col-start-8 dt:col-span-2 flex flex-col">
                <h3 className={labelClass}>Follow Us</h3>
                {/* Same list style as Explore: one column of icon + name links */}
                <ul className="flex flex-col gap-2 dt:gap-[max(0.5rem,calc(10*var(--t)))]">
                  {socials.map((s) => {
                    const Icon = SOCIAL_ICONS[s.type] || Globe
                    return (
                      <li key={s.href}>
                        <a href={s.href} target={s.type === 'email' ? undefined : '_blank'} rel="noopener noreferrer"
                           aria-label={`Nodamic on ${s.label}`}
                           className={`${linkClass} inline-flex items-center gap-2.5 dt:gap-[max(0.6rem,calc(12*var(--t)))]`}>
                          <Icon size={16} className="shrink-0 w-[1em] h-[1em]" />
                          {s.label}
                        </a>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Calls to action */}
          <div className="dt:col-start-10 dt:col-span-3 flex flex-col">
            {ctas.map((cta, i) => {
              const inner = (
                <>
                  <span className="flex items-center gap-3 dt:gap-[max(0.75rem,calc(14*var(--t)))] font-outfit font-[400] text-white
                                   text-[1.35rem] tp:text-[min(3.6vw,2.6svh)] dt:text-[max(1.25rem,calc(32*var(--t)))] leading-tight">
                    {cta.label}
                    <span className="grid place-items-center shrink-0 rounded-full bg-white text-[#0a0a0a] transition-transform duration-300 group-hover:rotate-45
                                     w-7 h-7 tp:w-[min(5vw,3.6svh)] tp:h-[min(5vw,3.6svh)] dt:w-[max(1.75rem,calc(36*var(--t)))] dt:h-[max(1.75rem,calc(36*var(--t)))]">
                      <ArrowUpRight className="w-[60%] h-[60%]" strokeWidth={2} />
                    </span>
                  </span>
                  <span className="mt-1 dt:mt-[max(0.25rem,calc(6*var(--t)))] font-outfit font-[300] text-white/50
                                   text-[0.9rem] tp:text-[min(2vw,1.5svh)] dt:text-[max(0.85rem,calc(17*var(--t)))]">
                    {cta.sub}
                  </span>
                </>
              )
              const cls = `group flex flex-col items-start text-left pointer-events-auto
                           ${i > 0 ? 'border-t border-white/10 pt-5 mt-5 dt:pt-[max(1.25rem,calc(26*var(--t)))] dt:mt-[max(1.25rem,calc(26*var(--t)))]' : ''}`
              return cta.action === 'contact' ? (
                <button key={cta.label} type="button" className={cls} onClick={() => setContactOpen(true)}>{inner}</button>
              ) : (
                <a key={cta.label} href={cta.href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
              )
            })}
          </div>
        </div>


        {/* Divider + copyright */}
        <div className="mt-10 tp:mt-[6svh] dt:mt-[max(2.5rem,calc(80*var(--t)))] pt-4 dt:pt-[max(1rem,calc(20*var(--t)))]
                        border-t border-white/10 font-outfit font-[300] text-white/50
                        text-[0.95rem] tp:text-[min(2.1vw,1.55svh)] dt:text-[max(0.9rem,calc(18*var(--t)))]">
          <span>© {year} {copyright}</span>
          <span className="mx-3 text-white/25" aria-hidden="true">|</span>
          <button type="button" onClick={() => setPrivacyOpen(true)} className="hover:text-white transition-colors duration-300">
            Privacy Policy
          </button>
        </div>
      </motion.div>

      {/* Oversized wordmark along the bottom: runs edge to edge across the screen ("n" touches the left
          edge, "c" the right) and is cut off by the screen's bottom edge */}
      {/* No overflow clipping on this screen's container: on windows wider than 2.1:1 the content area is
          narrower than the screen and would cut the wordmark short; the page itself clips at the screen edges.
          Outer div positions (centered, full screen width even inside the ultrawide content area);
          inner motion.div animates. Kept separate because the fade-in's transform would override the
          centering transform if both were on one element. */}
      <div aria-hidden="true" className="absolute bottom-0 left-1/2 w-screen -translate-x-1/2 pointer-events-none select-none">
        <motion.div custom={1} variants={fadeUp}>
          <img src={wordmark} alt="" draggable={false}
               className="block w-full h-auto brightness-0 invert translate-y-[24%]" />
        </motion.div>
      </div>
    </motion.div>
  )
})
