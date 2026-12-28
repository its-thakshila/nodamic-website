import { useRef, useCallback, memo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SquareChevronDownIcon } from './SquareChevronDownIcon'
import { GitHubIcon } from './GitHubIcon'
import Header from './Header'
import TeamScreen from './TeamScreen'
import StoriesScreen from './StoriesScreen'
import ContactScreen from './ContactScreen'
import PrivacyScreen from './PrivacyScreen'
import FooterScreen from './FooterScreen'
import { UI_CONTENT, LAYER_Z_INDEX, ANIMATION_TIMING } from '../../../config/hero.config'
import { useScrollState } from '../ScrollContext'

/* ─── Animation Variants ─────────────────────────────────────────────────── */
const fadeUp = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: ANIMATION_TIMING.duration,
      ease: [0.16, 1, 0.3, 1],
      delay: ANIMATION_TIMING.textDelay
    },
  },
}

const fadeUpCTA = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: ANIMATION_TIMING.duration,
      ease: [0.16, 1, 0.3, 1],
      delay: ANIMATION_TIMING.ctaDelay
    },
  },
}

const fadeIn = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: ANIMATION_TIMING.duration,
      ease: 'easeOut',
      delay: ANIMATION_TIMING.textDelay
    },
  },
}

/*
 * Layer 6 (z-60): OverlayUI
 * Contains all interactive architecture: Logo, Navigation (Header), Hero title,
 * Paragraph, Labels, CTA button, and Scroll discovery badge.
 */
export default memo(function OverlayUI({ isLoaded = false }) {
  const iconRef = useRef(null)
  const { activeScreen, setActiveScreen, isContactOpen = false, setContactOpen = () => {}, isPrivacyOpen = false, setPrivacyOpen = () => {} } = useScrollState() || { activeScreen: 0, setActiveScreen: () => {} }
  const isOverlayOpen = isContactOpen || isPrivacyOpen
  const closeOverlay = useCallback(() => {
    setContactOpen(false)
    setPrivacyOpen(false)
    document.getElementById('discover-btn')?.focus({ preventScroll: true })
  }, [setContactOpen, setPrivacyOpen])
  const screenContent = UI_CONTENT.screens[activeScreen] || UI_CONTENT.screens[0]

  // Reset animations when screen changes
  const animationKey = `screen-${activeScreen}`

  return (
    <div
      className="absolute inset-0 w-full dt:max-w-[calc(100vh*2.1)] mx-auto h-full px-6 sm:px-12 md:px-16 flex flex-col dt:grid dt:grid-cols-12 dt:grid-rows-[auto_1fr_auto] pointer-events-none select-none pt-[max(clamp(16px,4vh,40px),env(safe-area-inset-top))] pb-[max(clamp(20px,4vh,48px),env(safe-area-inset-bottom))] dt:px-[max(4rem,calc(64*var(--t)))] dt:pt-[max(3rem,calc(48*var(--t)))] dt:pb-[max(3rem,calc(48*var(--t)))]"
      style={{ zIndex: LAYER_Z_INDEX.overlayUI }}
    >
      {/* Ultrawide: the overlay (header included) stays in a centered area at most 2.1:1 wide, so the
          text frames the centered model evenly instead of drifting to the far screen edges. */}
      {/* Row 1: Logo & Navigation Bar (Interactive). Hidden on the footer screen, where the big wordmark
          is the branding, unless an overlay (e.g. Contact) is open and needs the Close button.
          Leaving the footer, it waits for the footer to fade out (0.45s) and then fades in with the next
          screen's content, on the same curve as TeamScreen's fade. */}
      <div
        inert={(screenContent.layoutVariant === 'footer' && !isOverlayOpen) || undefined}
        className={`dt:col-span-12 dt:row-start-1 pointer-events-auto shrink-0 z-50 transition-opacity ${
          screenContent.layoutVariant !== 'footer'
            ? 'opacity-100 duration-[800ms] delay-[480ms] ease-[cubic-bezier(0.25,0.1,0.4,1)]'
            : isOverlayOpen ? 'opacity-100 duration-500' : 'opacity-0 duration-500 !pointer-events-none'
        }`}
      >
        <Header isLoaded={isLoaded} isFooter={screenContent.layoutVariant === 'footer'} />
      </div>

      {/* Content Layout / Mobile Hero Composition */}
      <AnimatePresence mode="wait">
        {isLoaded && (
          <motion.div
            key={animationKey}
            inert={isOverlayOpen || undefined}
            className={`flex-1 flex flex-col dt:col-span-12 ${screenContent.layoutVariant === 'footer' ? 'absolute inset-0' : 'relative'} z-40 transition-opacity duration-500 ease-out ${isOverlayOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'} ${
              screenContent.layoutVariant === 'stories'
                ? '-mx-6 sm:-mx-12 md:-mx-16 w-[calc(100%+3rem)] sm:w-[calc(100%+6rem)] md:w-[calc(100%+8rem)]'
                : screenContent.layoutVariant === 'team'
                  ? '-mx-6 sm:mx-0 w-[calc(100%+3rem)] sm:w-full'
                  : 'w-full'
            } ${
              screenContent.layoutVariant === 'team' || screenContent.layoutVariant === 'stories'
                ? 'dt:row-start-2 dt:row-span-2 dt:items-start dt:justify-start'
                : screenContent.layoutVariant === 'footer'
                  ? ''
                : screenContent.layoutVariant === 'stacked-left'
                  // Text block centered vertically in the space between header and bottom, on every desktop shape
                  ? 'dt:justify-end dt:gap-0 dt:grid dt:grid-cols-12 dt:gap-x-[clamp(2rem,3.1vw,3rem)] dt:row-start-2 dt:row-span-2 dt:content-center dt:pb-[max(3rem,calc(48*var(--t)))]'
                : screenContent.layoutVariant === 'split-features'
                  ? 'dt:justify-end dt:gap-0 dt:grid dt:grid-cols-12 dt:gap-x-[clamp(2rem,3.1vw,3rem)] dt:row-start-2 dt:content-center dt:pb-[clamp(9rem,16svh,12rem)] dtw:pb-0'
                  : 'dt:justify-end dt:gap-0 dt:grid dt:grid-cols-12 dt:gap-x-[clamp(2rem,3.1vw,3rem)] dt:row-start-3 dt:items-end dt:pb-[max(clamp(3.3rem,5.2vw,5rem),calc(80*var(--t)))]'
            } ${(screenContent.layoutVariant === 'stacked-left' || screenContent.layoutVariant === 'team' || screenContent.layoutVariant === 'stories') ? 'justify-center' : 'justify-between'}`}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            {/* Team & Stories Screens: completely bypass the standard layout */}
            {screenContent.layoutVariant === 'footer' ? (
              <FooterScreen />
            ) : screenContent.layoutVariant === 'team' ? (
              <TeamScreen />
            ) : screenContent.layoutVariant === 'stories' ? (
              <StoriesScreen bodyParagraph={screenContent.bodyParagraph} />
            ) : (
            <>
            {/* Product Placeholder for Mobile Flexbox Composition (absorbs extra vertical space) */}
            {screenContent.layoutVariant !== 'stacked-left' && (
              <div className="w-full flex-[1.5] min-h-[30svh] shrink-0 dt:hidden" />
            )}

            {/* Text Group (Maintains a tight, near-constant gap between typography elements on mobile) */}
            <div
              className={`flex flex-col gap-[clamp(16px,2svh,24px)] dt:contents shrink-0 ${screenContent.layoutVariant === 'stacked-left' ? 'stacked-left-lift' : ''}`}
              // Stacked-left screens lift the text toward the top on phones and portrait tablets
              // (see .stacked-left-lift in index.css)
            >
              {/* TITLE & DESKTOP CTA */}
              <motion.div
                className={`relative w-full ${
                  screenContent.layoutVariant === 'stacked-left'
                    ? 'dt:col-span-7 self-start dt:self-end'
                    : screenContent.layoutVariant === 'split-features'
                      ? 'dt:col-start-1 dt:col-span-5 dt:row-start-1 self-start dt:self-end'
                      : 'dt:col-span-7 self-start dt:self-end'
                  }`}
                variants={{
                  hidden: {},
                  visible: { transition: { staggerChildren: 0.1 } },
                  exit: { opacity: 0, transition: { duration: 0.4 } }
                }}
              >
                <motion.h2
                  aria-level={1}
                  custom={0}
                  variants={fadeUp}
                  className="font-outfit text-[min(clamp(2.5rem,18.5vw,4.2rem),8svh)] sm:text-[clamp(3.8rem,10vw,4.5rem)] md:text-[clamp(4.5rem,7.5vw,6rem)] tp:text-[min(12vw,8svh)] dt:text-[max(clamp(4.25rem,7.65vw,7.3rem),calc(137.6*var(--t)))] font-[400] leading-[0.88] text-white relative z-10 dt:whitespace-nowrap -ml-[0.04em]"
                  style={{ letterSpacing: '-0.035em' }}
                >
                  {screenContent.headingTitle}<br />
                  <span className={screenContent.subtitleSameSize ? undefined : 'text-[0.8em]'}>{screenContent.headingSubtitle}</span>
                </motion.h2>

                {/* DESKTOP CTA */}
                {screenContent.ctaButtonText && (
                  <motion.div custom={1} variants={fadeUpCTA} className="hidden dt:block absolute dt:-bottom-[max(clamp(2rem,3.1vw,3rem),calc(56*var(--t)))] left-0 z-20">
                    <button
                      id="desktop-scroll-btn"
                      className="flex items-center gap-3 pointer-events-auto bg-transparent w-auto h-auto text-white/90 hover:text-white transition-colors duration-300 font-outfit uppercase tracking-[0.08em] dt:text-[max(clamp(0.7rem,1vw,0.95rem),calc(16.8*var(--t)))] dt:whitespace-nowrap"
                      onMouseEnter={() => iconRef.current?.startAnimation?.()}
                      onMouseLeave={() => iconRef.current?.stopAnimation?.()}
                      onClick={() => setActiveScreen(1)}
                    >
                      <SquareChevronDownIcon ref={iconRef} size={20} className="shrink-0" />
                      <span className="leading-none pt-[0.15em]">{screenContent.ctaButtonText}</span>
                    </button>
                  </motion.div>
                )}
              </motion.div>

              {/* BODY PARAGRAPH & GITHUB BUTTON */}
              <motion.div
                className={`flex flex-col w-full dt:mb-2 ${
                  screenContent.layoutVariant === 'stacked-left'
                    ? 'dt:col-span-7 self-start dt:self-start items-start justify-start dt:mt-[max(3.5vh,calc(38*var(--t)))] dt:justify-self-start'
                    : screenContent.layoutVariant === 'split-features'
                      ? 'dt:col-start-1 dt:col-span-6 dt:row-start-2 self-start dt:self-start items-start justify-start dt:mt-[2vh] dt:justify-self-start'
                      : 'dt:col-span-5 dt:col-start-8 self-start dt:self-end items-start dt:items-end justify-end dt:justify-self-end'
                  }`}
                variants={{
                  hidden: { opacity: 0 },
                  visible: { opacity: 1, transition: { duration: ANIMATION_TIMING.duration, ease: 'easeOut', delay: ANIMATION_TIMING.textDelay } },
                  exit: { opacity: 0, transition: { duration: 0.3 } }
                }}
              >
                <p
                  className={`font-outfit text-[min(clamp(1rem,5.6vw,1.2rem),2.4svh)] sm:text-[1.15rem] md:text-[1.3rem] tp:text-[min(3.3vw,2.4svh)] dt:text-[max(clamp(1.125rem,1.8vw,1.7rem),calc(30.4*var(--t)))] font-light leading-[1.25] dt:leading-[1.15] text-white/70 dt:text-white/80 dt:whitespace-nowrap ${
                    (screenContent.layoutVariant === 'stacked-left' || screenContent.layoutVariant === 'split-features') ? 'text-left' : 'text-left dt:text-right'
                    }`}
                  style={{ letterSpacing: '0.001em' }}
                >
                  <span className="hidden dt:inline">
                    {screenContent.bodyParagraph.desktop.split('\n').map((line, index, array) => (
                      <span key={`desktop-${index}`}>
                        {line}
                        {index < array.length - 1 && <br />}
                      </span>
                    ))}
                  </span>
                  <span className="hidden sm:inline dt:hidden">
                    {screenContent.bodyParagraph.tablet.split('\n').map((line, index, array) => (
                      <span key={`tablet-${index}`}>
                        {line}
                        {index < array.length - 1 && <br />}
                      </span>
                    ))}
                  </span>
                  <span className="sm:hidden">
                    {screenContent.bodyParagraph.mobile}
                  </span>
                </p>

                {/* GITHUB BUTTON */}
                {screenContent.githubButton && (
                  <motion.a
                    href="https://github.com/its-thakshila/nodamic-smart-power-socket"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 dt:mt-[max(2rem,calc(32*var(--t)))] flex items-center gap-2 text-white font-outfit text-[1.1rem] tp:text-[min(2.7vw,2svh)] dt:text-[max(1.25rem,calc(22.4*var(--t)))] font-[500] tracking-wide pointer-events-auto hover:opacity-75 transition-opacity"
                    variants={fadeIn}
                  >
                    <GitHubIcon size={28} className="dt:w-[max(2rem,calc(32*var(--t)))] dt:h-[max(2rem,calc(32*var(--t)))]" />
                    <span>GitHub</span>
                  </motion.a>
                )}
              </motion.div>

              {/* FEATURES LIST (For Screen 2) */}
              {screenContent.featuresList && (
                <motion.div
                  className={`hidden dt:flex flex-col w-full ${
                    screenContent.layoutVariant === 'stacked-left'
                      ? 'dt:col-span-5 dt:col-start-8 self-start dt:self-center dt:-translate-y-[14svh] gap-6 dt:gap-8 mt-8 dt:mt-0'
                      : 'dt:absolute dt:bottom-0 dt:left-0 dt:pb-[clamp(2.5rem,4vw,4rem)] dtw:relative dtw:w-auto dtw:justify-self-end dtw:col-start-10 dtw:col-span-3 dtw:row-start-1 dtw:row-span-2 dtw:self-center dtw:bottom-auto dtw:left-auto dtw:pb-0'
                  }`}
                  variants={{
                    hidden: { opacity: 0 },
                    visible: { opacity: 1, transition: { duration: ANIMATION_TIMING.duration, ease: 'easeOut', delay: ANIMATION_TIMING.textDelay + 0.15 } },
                    exit: { opacity: 0, transition: { duration: 0.3 } }
                  }}
                >
                  {/* Divider — visible only in horizontal mode (lg to 1300px) */}
                  {screenContent.layoutVariant === 'split-features' && (
                    <div className="w-full border-t-2 border-white/20 mb-7 dtw:hidden" />
                  )}

                  {/* Items: horizontal between lg–1300px, vertical above 1300px */}
                  <div className={`flex w-full ${
                    screenContent.layoutVariant === 'split-features'
                      ? 'flex-row justify-between gap-x-[clamp(1rem,2vw,4rem)] dtw:flex-col dtw:gap-x-0 dtw:gap-y-[max(2rem,calc(32*var(--t)))]'
                      : 'flex-col gap-6 dt:gap-8'
                  }`}>
                    {screenContent.featuresList.map((feat, idx) => (
                      <div key={idx} className="flex flex-col gap-1 dt:gap-1.5 min-w-0">
                        <h3 className="font-outfit text-white text-[min(clamp(1.1rem,5vw,1.3rem),2.3svh)] sm:text-[1.2rem] md:text-[1.4rem] dt:text-[max(clamp(1.125rem,1.7vw,1.65rem),calc(29.6*var(--t)))] font-[500] tracking-wide">
                          {feat.title}
                        </h3>
                        <p className="font-outfit text-white/70 text-[min(clamp(0.95rem,4vw,1.1rem),1.9svh)] sm:text-[1.05rem] md:text-[1.15rem] dt:text-[max(clamp(0.875rem,1.17vw,1.125rem),calc(20*var(--t)))] leading-[1.3] whitespace-pre-line font-[300]">
                          {feat.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* MOBILE CTA */}
              {screenContent.ctaButtonText && (
                <motion.div
                  className="w-full dt:hidden pointer-events-auto shrink-0"
                  variants={{
                    hidden: { opacity: 0, y: 28 },
                    visible: { opacity: 1, y: 0, transition: { duration: ANIMATION_TIMING.duration, ease: [0.16, 1, 0.3, 1], delay: ANIMATION_TIMING.ctaDelay } },
                    exit: { opacity: 0, transition: { duration: 0.3 } }
                  }}
                >
                  <button
                    id="mobile-scroll-btn"
                    className="flex items-center justify-start gap-3 pointer-events-auto bg-transparent w-full min-h-[48px] text-white/90 hover:text-white transition-colors duration-300 font-outfit uppercase tracking-[0.08em] text-[clamp(0.75rem,3.9vw,0.95rem)] tp:text-[min(2vw,1.5svh)]"
                    onClick={() => setActiveScreen(1)}
                  >
                    <SquareChevronDownIcon size={20} className="shrink-0" />
                    <span className="leading-none pt-[0.15em]">{screenContent.ctaButtonText}</span>
                  </button>
                </motion.div>
              )}
            </div>
            </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contact overlay: on top of the active screen, which fades out underneath */}
      <AnimatePresence>
        {isLoaded && isContactOpen && <ContactScreen key="contact" onClose={closeOverlay} />}
        {isLoaded && isPrivacyOpen && <PrivacyScreen key="privacy" onClose={closeOverlay} />}
      </AnimatePresence>
    </div>
  )
})
