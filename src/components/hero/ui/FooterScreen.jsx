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
 * wordmark (soft angled gradient) runs along the bottom within the side margins, cut off by the bottom edge.
 * The header is hidden on this screen (see OverlayUI).
 * Sizes use the footer desktop unit (--ft, see .footer-wm in index.css) and the tp/base scales on tablets/phones.
 */

const ease = [0.16, 1, 0.3, 1]
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: ANIMATION_TIMING.duration, ease, delay: 0.1 + i * 0.08,
    // The slide starts fast, but the fade is gradual (same as TeamScreen), so it never looks like a pop on phones
    opacity: { duration: 0.8, ease: [0.25, 0.1, 0.4, 1], delay: 0.1 + i * 0.08 } } }),
  exit: { opacity: 0, y: 16, transition: { duration: 0.45, ease: [0.4, 0, 0.6, 1] } },
}

// The footer wordmark's fill: its letter shapes as a mask over a soft diagonal white-to-grey gradient
const WORDMARK_FILL = {
  background: 'linear-gradient(115deg, #ffffff 22%, #c9c9c9 55%, #8f8f8f 100%)',
  WebkitMaskImage: `url("${wordmark}")`, maskImage: `url("${wordmark}")`,
  WebkitMaskSize: '100% 100%', maskSize: '100% 100%',
  WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
}

const SOCIAL_ICONS = {
  linkedin: LinkedInIcon, x: XIcon, instagram: InstagramIcon, youtube: YouTubeIcon, facebook: FacebookIcon,
  tiktok: TikTokIcon, github: GitHubIcon, email: Mail, web: Globe,
}

const labelClass = `font-outfit font-[400] text-white
  text-[max(0.95rem,min(4.6vw,2.3svh))] tp:text-[min(3vw,2.2svh)] dt:text-[max(1rem,calc(20*var(--ft)))]
  mb-[max(0.6rem,1.4svh)] tp:mb-[1.4svh] dt:mb-[max(0.75rem,calc(16*var(--ft)))]`
const linkClass = `font-outfit font-[300] text-white/55 hover:text-white transition-colors duration-300 text-left
  text-[max(0.9rem,min(4.4vw,2.1svh))] tp:text-[min(2.8vw,2svh)] dt:text-[max(0.9rem,calc(18*var(--ft)))]`

export default memo(function FooterScreen() {
  const { setActiveScreen, setContactOpen = () => {}, setPrivacyOpen = () => {} } = useScrollState() || {}
  const { blurb, explore, socials, ctas, copyright } = FOOTER_CONFIG
  const year = new Date().getFullYear()

  return (
    <motion.div
      className="footer-wm absolute inset-0 flex flex-col
                 px-6 sm:px-12 md:px-16 dt:px-[max(4rem,calc(64*var(--t)))]
                 pt-[max(2.5rem,7svh)] tp:pt-[8svh] dt:pt-[max(4rem,calc(120*var(--ft)))]"
      initial="hidden"
      animate="visible"
      exit="exit"
    >
      {/* Fills the height above the wordmark and never shrinks below its text, so nothing gets covered;
          the divider + copyright bar rests just above the wordmark (one group with it) on every screen.
          The text scales with the screen (width and height; --ft on desktop) so the content fills the space. */}
      <motion.div custom={0} variants={fadeUp}
                  className="relative z-10 w-full pointer-events-auto flex-[1_0_auto] flex flex-col
                             pb-6 tp:pb-[4svh] dt:pb-[max(1.5rem,calc(36*var(--ft)))] footer-content">
        <div className="footer-groups flex-[1_0_auto] flex flex-col gap-[clamp(1.5rem,5.5svh,3.5rem)] tp:gap-[5svh]
                        dt:content-start
                        dt:grid dt:grid-cols-12 dt:gap-x-[clamp(2rem,3.1vw,3rem)] dt:gap-y-0">

          {/* Blurb */}
          <p className="dt:col-span-4 font-outfit font-[400] text-white leading-[1.25]
                        text-[max(1.1rem,min(6.2vw,3svh))] tp:text-[min(4.4vw,3.2svh)]
                        dt:text-[max(clamp(1.125rem,1.8vw,1.7rem),calc(30.4*var(--ft)))]">
            {blurb}
          </p>

          <div className="grid grid-cols-2 gap-6 dt:contents">
            {/* Explore */}
            <nav aria-label="Explore" className="dt:col-start-6 dt:col-span-2 flex flex-col">
              <h3 className={labelClass}>Explore</h3>
              <ul className="flex flex-col gap-[max(0.5rem,1.5svh)] tp:gap-[1.4svh] dt:gap-[max(0.5rem,calc(10*var(--ft)))]">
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
                <ul className="flex flex-col gap-[max(0.5rem,1.5svh)] tp:gap-[1.4svh] dt:gap-[max(0.5rem,calc(10*var(--ft)))]">
                  {socials.map((s) => {
                    const Icon = SOCIAL_ICONS[s.type] || Globe
                    return (
                      <li key={s.href}>
                        <a href={s.href} target={s.type === 'email' ? undefined : '_blank'} rel="noopener noreferrer"
                           aria-label={`Nodamic on ${s.label}`}
                           className={`${linkClass} inline-flex items-center gap-2.5 dt:gap-[max(0.6rem,calc(12*var(--ft)))]`}>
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
                  <span className="flex items-center gap-3 dt:gap-[max(0.75rem,calc(14*var(--ft)))] font-outfit font-[400] text-white
                                   text-[max(1.25rem,min(6.6vw,3.2svh))] tp:text-[min(4.6vw,3.3svh)] dt:text-[max(1.25rem,calc(32*var(--ft)))] leading-tight">
                    {cta.label}
                    <span className="grid place-items-center shrink-0 rounded-full bg-white text-[#0a0a0a] transition-transform duration-300 group-hover:rotate-45
                                     w-[max(1.75rem,min(7.6vw,3.7svh))] h-[max(1.75rem,min(7.6vw,3.7svh))] tp:w-[min(6.4vw,4.6svh)] tp:h-[min(6.4vw,4.6svh)] dt:w-[max(1.75rem,calc(36*var(--ft)))] dt:h-[max(1.75rem,calc(36*var(--ft)))]">
                      <ArrowUpRight className="w-[60%] h-[60%]" strokeWidth={2} />
                    </span>
                  </span>
                  <span className="mt-1 dt:mt-[max(0.25rem,calc(6*var(--ft)))] font-outfit font-[300] text-white/50
                                   text-[max(0.85rem,min(3.9vw,1.9svh))] tp:text-[min(2.6vw,1.9svh)] dt:text-[max(0.85rem,calc(17*var(--ft)))]">
                    {cta.sub}
                  </span>
                </>
              )
              const cls = `group flex flex-col items-start text-left pointer-events-auto
                           ${i > 0 ? 'border-t border-white/10 pt-5 mt-5 dt:pt-[max(1.25rem,calc(26*var(--ft)))] dt:mt-[max(1.25rem,calc(26*var(--ft)))]' : ''}`
              return cta.action === 'contact' ? (
                <button key={cta.label} type="button" className={cls} onClick={() => setContactOpen(true)}>{inner}</button>
              ) : (
                <a key={cta.label} href={cta.href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
              )
            })}
          </div>
        </div>


        {/* Divider + copyright */}
        <div className="footer-legal mt-[clamp(1.5rem,4svh,2.5rem)] tp:mt-[6svh] dt:mt-[max(2.5rem,calc(80*var(--ft)))] pt-4 dt:pt-[max(1rem,calc(20*var(--ft)))]
                        border-t border-white/10 font-outfit font-[300] text-white/50
                        text-[max(0.85rem,min(3.9vw,1.9svh))] tp:text-[min(2.8vw,2svh)] dt:text-[max(0.9rem,calc(18*var(--ft)))]">
          <span>© {year} {copyright}</span>
          <span className="mx-3 text-white/25" aria-hidden="true">|</span>
          <button type="button" onClick={() => setPrivacyOpen(true)} className="hover:text-white transition-colors duration-300">
            Privacy Policy
          </button>
        </div>
      </motion.div>

      {/* Oversized wordmark along the bottom: spans the same side margins as the header and content
          ("n" lines up with the logo) and is cut off by the screen's bottom edge. On desktop the "c" meets
          the right margin; on phones and portrait tablets it stays large and is cropped at the right margin
          between whole letters ("nod" / "noda", see .footer-wm in index.css).
          Drawn as the wordmark's letter shapes (a mask) over a slight angled gradient instead of flat white.
          It takes the height left under the content (up to 76% of its own), so on very short screens it's
          cropped more instead of covering the text. */}
      <div aria-hidden="true" className="shrink min-h-0 h-[var(--wm-visible)] overflow-hidden pointer-events-none select-none">
        <motion.div custom={1} variants={fadeUp}>
          <div className="footer-wm-art aspect-[1186.21/222.82]" style={WORDMARK_FILL} />
        </motion.div>
      </div>
    </motion.div>
  )
})
