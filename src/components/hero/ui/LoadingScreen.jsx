import { useProgress } from '@react-three/drei'
import { useState, useEffect, useRef, memo } from 'react'
import wordmark from '../../../assets/wordmark.svg'

/*
 * Loading screen: the nodamic wordmark, dim, fills with white liquid flowing in from the left, then the
 * screen fades out.
 * The site loads in a few big chunks, so following real progress would make the fill jump and stall.
 * Instead the fill runs continuously on a time curve sized to this visitor's connection: when the
 * loader appears, the main script's measured download speed estimates how long the rest (3D model,
 * lighting) will take. The fill eases toward ~95% by that time, keeps inching forward if loading runs
 * longer, and glides to 100% as soon as the scene is actually ready.
 */

const FILL_MS = 700           // final glide to 100% once everything is ready, before the screen fades
const REMAINING_BYTES = 1.3e6 // what's left after the main script: lighting (~1.0 MB) + model (~0.3 MB), compressed
const RENDER_MS = 1800        // decoding the lighting, preparing shaders and the first 3D frame
const MIN_MS = 1500           // shortest fill (cached / very fast visits): always a visible flow
const MAX_MS = 25000
const SOFT_CAP = 95           // fill reached at the estimated time
const HARD_CAP = 98           // overtime creep never passes this before the scene is ready
const PARALLEL = 3            // downloads sharing the connection: main script + preloaded lighting + model

// Estimated time the scene will be ready, in ms on the performance.now() timeline
function estimateLoadEndMs() {
  const now = performance.now()
  const main = performance.getEntriesByType('resource')
    .filter((e) => /\.js(\?|$)/.test(e.name) && e.transferSize > 0 && e.duration > 0)
    .sort((x, y) => y.transferSize - x.transferSize)[0]
  if (!main) return now + MIN_MS // main script came from cache: everything else will be quick too
  // The lighting and model are preloaded (index.html), so they download alongside the main script,
  // each getting roughly the same share of the connection
  const perStream = main.transferSize / main.duration // bytes/ms one download got
  const alreadyFetched = perStream * (PARALLEL - 1) * main.duration
  const remaining = Math.max(0, REMAINING_BYTES - alreadyFetched)
  const downloadMs = remaining / (perStream * PARALLEL) // now the rest has the whole connection
  return now + Math.min(MAX_MS, Math.max(MIN_MS, downloadMs + RENDER_MS))
}

// Where the HTML loader (index.html) left off, measured in main.jsx; the fill continues from here.
// Read lazily: this module is evaluated (via imports) before main.jsx's own code runs.
let bootFill = null
const getBootFill = () => (bootFill ??= (typeof window !== 'undefined' && window.__bootFill) || 0)

// Fill (handed-over level → HARD_CAP) for a share of the estimated time: brisk start, gentle slow-down, slow creep
function fillAt(x) {
  const start = getBootFill()
  return start + (100 - start) * (curve(x) / 100)
}
function curve(x) {
  if (x <= 1) return SOFT_CAP * (1 - Math.exp(-2.2 * x)) / (1 - Math.exp(-2.2))
  return SOFT_CAP + (HARD_CAP - SOFT_CAP) * (1 - Math.exp(-(x - 1)))
}

// The wordmark's letter shapes as a mask, so the liquid only shows inside the letters
const LETTER_MASK = {
  // Quoted: the build may inline the SVG as a data URL containing quotes/spaces
  WebkitMaskImage: `url("${wordmark}")`, maskImage: `url("${wordmark}")`,
  WebkitMaskSize: '100% 100%', maskSize: '100% 100%',
  WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
}

// One gentle wave layer on the liquid's leading edge (right side): a smooth swell, one wavelength per
// logo height, drawn on a strip twice the logo's height so drifting it by half its length loops
// seamlessly. Widths/offsets are % of the wordmark's width, so it looks the same at every size.
// Three layers (faint back, soft middle, solid front) each drift at their own speed and direction
// (see .loader-wave-* in index.css).
const SWELL = 'M10 0 C 0 12.5 0 37.5 10 50 C 20 62.5 20 87.5 10 100 C 0 112.5 0 137.5 10 150 C 20 162.5 20 187.5 10 200 H 0 V 0 Z'
const Wave = ({ className = '', style }) => (
  <svg
    viewBox="0 0 20 200"
    preserveAspectRatio="none"
    aria-hidden="true"
    className={`absolute top-0 left-full h-[200%] w-[4%] fill-white ${className}`}
    style={style}
  >
    <path d={SWELL} />
  </svg>
)

export default memo(function LoadingScreen({ onReady, isModelRendered }) {
  const { progress, active } = useProgress()
  const [fading, setFading] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [complete, setComplete] = useState(false)
  const liquidRef = useRef(null)
  const barRef = useRef(null)

  // Continuous fill as a transform animation run by the browser's compositor, so it keeps moving
  // smoothly even while the main thread is busy parsing the 3D model and compiling shaders.
  // The liquid is full width and slides in from the left (translateX -100% → 0).
  const animRef = useRef(null)
  const startRef = useRef(0)
  const totalRef = useRef(MIN_MS)
  useEffect(() => {
    const el = liquidRef.current
    if (!el) return
    const start = performance.now()
    const total = estimateLoadEndMs() - start
    startRef.current = start
    totalRef.current = total
    // Sample the fill curve into keyframes; run to 1.6× the estimate (the slow overtime creep)
    const steps = 24, span = 1.6
    const frames = Array.from({ length: steps + 1 }, (_, i) => ({
      transform: `translateX(${fillAt((i / steps) * span) - 100}%)`,
    }))
    animRef.current = el.animate(frames, { duration: total * span, easing: 'linear', fill: 'forwards' })
    return () => animRef.current?.cancel()
  }, [])

  // When everything is ready: glide from wherever the fill is to full
  useEffect(() => {
    if (!complete || !liquidRef.current) return
    const elapsed = (performance.now() - startRef.current) / totalRef.current
    const now = fillAt(Math.min(elapsed, 1.6))
    animRef.current?.cancel()
    liquidRef.current.animate(
      [{ transform: `translateX(${now - 100}%)` }, { transform: 'translateX(0%)' }],
      { duration: FILL_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' },
    )
    barRef.current?.setAttribute('aria-valuenow', '100')
  }, [complete])

  // Progress for assistive tech, updated a few times a second
  useEffect(() => {
    if (complete) return
    const id = setInterval(() => {
      const x = (performance.now() - startRef.current) / totalRef.current
      barRef.current?.setAttribute('aria-valuenow', String(Math.round(fillAt(Math.min(x, 1.6)))))
    }, 250)
    return () => clearInterval(id)
  }, [complete])

  // Main loading completion logic
  // document.fonts.ready can hang forever on iOS Safari in certain conditions,
  // so we race it against a timeout to guarantee the loading screen always dismisses.
  useEffect(() => {
    let isMounted = true

    if (progress === 100 && !active && isModelRendered && !complete && !hidden) {
      const fontTimeout = new Promise((resolve) => setTimeout(resolve, 3000))
      Promise.race([document.fonts.ready, fontTimeout]).then(() => {
        if (isMounted) setComplete(true)
      })
    }

    return () => { isMounted = false }
  }, [progress, active, isModelRendered, complete, hidden])

  // Once complete: let the fill finish its last stretch, then fade the screen away.
  // (Kept in its own effect so the completion effect re-running can't cancel this timer.)
  useEffect(() => {
    if (!complete) return
    const t = setTimeout(() => {
      onReady()
      setFading(true)
    }, FILL_MS)
    return () => clearTimeout(t)
  }, [complete, onReady])

  // Remove from DOM after fade completes
  useEffect(() => {
    if (fading) {
      const hideTimer = setTimeout(() => setHidden(true), 600)
      return () => clearTimeout(hideTimer)
    }
  }, [fading])

  if (hidden) return null

  return (
    <div
      className={`absolute inset-0 z-[100] flex items-center justify-center bg-[#0a0a0a] transition-opacity duration-500 ease-out pointer-events-none ${fading ? 'opacity-0' : 'opacity-100'}`}
      role="progressbar"
      aria-label="Loading"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      ref={barRef}
    >
      <div className="relative w-[min(13rem,52vw)] sm:w-[clamp(12rem,22vw,15rem)] dt:w-[max(11rem,calc(280*var(--t)))]">
        {/* Dim base */}
        <img src={wordmark} alt="" draggable={false} className="block w-full h-auto brightness-0 invert opacity-[0.14] select-none" />

        {/* Liquid: flows in from the left inside the letter shapes (the wordmark is used as a mask), with
            three gentle wave layers along its leading edge for a fluid look */}
        <div className="absolute inset-0 overflow-hidden" style={LETTER_MASK}>
          <div ref={liquidRef} className="absolute inset-0 will-change-transform" style={{ transform: `translateX(${getBootFill() - 100}%)` }}>
            <Wave className="loader-wave-1" style={{ opacity: 0.18, marginLeft: '6%' }} />
            <Wave className="loader-wave-2" style={{ opacity: 0.38, marginLeft: '3%' }} />
            <Wave className="loader-wave-3" />
            <div className="absolute inset-0 bg-white" />
          </div>
        </div>
      </div>
    </div>
  )
})
