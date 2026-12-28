import { useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react'
import BackgroundLayer from './layers/BackgroundLayer'
import NoiseLayer from './layers/NoiseLayer'
import LightBeamLayer from './layers/LightBeamLayer'
import RadialGlowLayer from './layers/RadialGlowLayer'
import HeroScene from './scene/HeroScene'
import StillScene from './scene/StillScene'
import { has3D } from './scene/support3d'
import ReflectionLayer from './layers/ReflectionLayer'
import OverlayUI from './ui/OverlayUI'
import ForegroundGrainLayer from './layers/ForegroundGrainLayer'
import WebGLErrorBoundary from './scene/WebGLErrorBoundary'
import LoadingScreen from './ui/LoadingScreen'
// import { DiagnosticProvider } from './DiagnosticContext'
// import MobileDiagnosticUI from './MobileDiagnosticUI'

import { ScrollProvider } from './ScrollContext'
import { MODEL_CONFIG, DEBUG_FLAGS } from '../../config/hero.config'
import { TEAM } from '../../data/team'
import posts from '../../data/stories.json'

// Dev-only tuning panel (pulls in `leva`): loaded on demand so it never ships in the main bundle.
const ResponsiveDebugger = lazy(() => import('./debug/ResponsiveDebugger'))

// Images for the Stories & Team screens. Warmed up only after the hero is on screen,
// so they never compete with the 3D assets the first screen is waiting for.
const DEFERRED_IMAGES = [
  ...posts.map((p) => `${import.meta.env.BASE_URL}${p.image.replace(/^\//, '')}`),
  ...TEAM.map((m) => m.photo),
]

/*
 * Cinematic Layered Hero Architecture
 * Isolated stacking context ensuring strict rendering hierarchy from Layer 0 to Layer 7.
 */
export default function Hero() {
  const [isSceneReady, setIsSceneReady] = useState(false)
  const [isModelRendered, setIsModelRendered] = useState(false)
  const safariTimeoutRef = useRef(null)

  const handleSceneReady = useCallback(() => {
    console.log('[DEBUG] Hero.jsx: handleSceneReady called. isSceneReady becoming true.')
    setIsSceneReady(true)
  }, [])

  const handleModelReady = useCallback(() => {
    console.log('[DEBUG] Hero.jsx: handleModelReady called. isModelRendered becoming true.')
    setIsModelRendered(true)
  }, [])

  // Safety net: if isModelRendered never fires (e.g., Safari WebGL context crash),
  // force-dismiss the loading screen after 12 seconds so users aren't stuck forever.
  useEffect(() => {
    safariTimeoutRef.current = setTimeout(() => {
      if (!isModelRendered) {
        console.warn('[DEBUG] Hero.jsx: Safety timeout — forcing isModelRendered after 12s.')
        setIsModelRendered(true)
      }
    }, 12000)
    return () => clearTimeout(safariTimeoutRef.current)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isSceneReady) return
    const warm = () => DEFERRED_IMAGES.forEach((src) => { const img = new Image(); img.decoding = 'async'; img.src = src })
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warm, { timeout: 2000 })
      return () => window.cancelIdleCallback(id)
    }
    const t = setTimeout(warm, 500)
    return () => clearTimeout(t)
  }, [isSceneReady])

  return (
    <ScrollProvider totalScreens={6}>
      {MODEL_CONFIG.debugResponsive && <Suspense fallback={null}><ResponsiveDebugger /></Suspense>}
      <section className="relative w-full h-[100svh] lg:h-screen overflow-hidden bg-[#0a0a0a] isolate">
        {/* Layer 0 (z-0): Dark monochrome radial gradients & perimeter vignette */}
        {DEBUG_FLAGS.showBackgroundLayer && <BackgroundLayer />}

        {/* Layer 1 (z-10): Very subtle procedural base texture grain */}
        {DEBUG_FLAGS.showNoiseLayer && <NoiseLayer />}

        {/* Layer 2 (z-20): Large cinematic studio softbox light beam with drift */}
        {DEBUG_FLAGS.showLightBeamLayer && <LightBeamLayer />}

        {/* Layer 3 (z-30): Soft separation glow positioned directly behind the product */}
        {DEBUG_FLAGS.showRadialGlowLayer && <RadialGlowLayer />}

        {/* Layer 4 (z-40): React Three Fiber showcase canvas (transparent background) */}
        <WebGLErrorBoundary>
          {has3D
            ? <HeroScene startAnimations={isSceneReady} onModelReady={handleModelReady} />
            : <StillScene onModelReady={handleModelReady} />}
        </WebGLErrorBoundary>

        {/* Layer 5 (z-50): CSS atmospheric soft diagonal tempered glass reflections */}
        {DEBUG_FLAGS.showReflectionLayer && <ReflectionLayer />}

        {/* Layer 6 (z-60): All interactive elements (Logo, Nav, Title, Paragraph, CTA) */}
        {DEBUG_FLAGS.showOverlayUI && <OverlayUI isLoaded={isSceneReady} />}

        {/* Layer 7 (z-70): Unifying foreground film grain (~1.8% opacity) */}
        {DEBUG_FLAGS.showForegroundGrainLayer && <ForegroundGrainLayer />}

        <LoadingScreen onReady={handleSceneReady} isModelRendered={isModelRendered} />

        {/* <MobileDiagnosticUI /> */}
        {/* Layer 8 (z-80): Landscape Blocker for Mobile Phones */}
        <div className="hidden landscape:[@media(max-height:510px)]:flex fixed inset-0 z-[9999] bg-[#0a0a0a] flex-col items-center justify-center px-6 text-center">
          <div className="w-12 h-12 mb-6 text-white/50 animate-pulse">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
          </div>
          <h3 className="text-xl font-medium text-white/90 mb-2 font-outfit tracking-tight">Please rotate your device</h3>
          <p className="text-sm text-white/50 font-outfit max-w-[280px]">
            This experience is designed to be viewed in portrait mode on mobile devices.
          </p>
        </div>
      </section>
    </ScrollProvider>
  )
}
