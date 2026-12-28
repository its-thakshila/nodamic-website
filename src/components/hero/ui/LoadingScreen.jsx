import { useProgress } from '@react-three/drei'
import { useState, useEffect, useRef, memo } from 'react'
import { has3D } from '../scene/support3d'

/*
 * Loading screen controller. The loader itself (dim nodamic wordmark filling with white liquid from the
 * left, three drifting wave layers on its edge) lives in index.html, so it shows from the first paint.
 * It sits next to React's root (never replaced or moved); this component takes it over once the app
 * starts, so there's one continuous loader: no second copy, no re-decoded mask, no jump at a handover.
 *
 * The site loads in a few big chunks, so following real progress would make the fill jump and stall.
 * Instead the fill runs continuously on a time curve sized to this visitor's connection: the main
 * script's measured download speed estimates how long the rest (3D model, lighting) will take. The fill
 * eases toward ~95% by then, creeps on if loading runs longer, and glides to 100% when the scene is
 * actually ready; then the loader fades out and is removed.
 * Each step continues from wherever the liquid is right now (commitStyles + a single target keyframe),
 * using plain transform animations that Safari and Chrome keep running while the page is busy.
 */

const FILL_MS = 700           // final glide to 100% from near-full; longer when more is left (up to FILL_MAX_MS)
const FILL_MAX_MS = 1600
const FADE_MS = 500
const REMAINING_BYTES = 1.3e6 // what's left after the main script: lighting (~1.0 MB) + model (~0.3 MB), compressed
const RENDER_MS = 1800        // decoding the lighting, preparing shaders and the first 3D frame
const MIN_MS = 1500           // shortest fill (cached / very fast visits): always a visible flow
const MAX_MS = 25000
const SOFT_CAP = 95           // fill reached at the estimated time
const HARD_CAP = 98           // overtime creep never passes this before the scene is ready
const CREEP_MS = 9000         // how long the overtime creep takes to approach HARD_CAP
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

// Current fill (0–100) of the liquid element, read from its live transform
function readFill(el) {
  const w = el.getBoundingClientRect().width
  if (!w) return 0
  const x = new DOMMatrixReadOnly(getComputedStyle(el).transform).m41
  return Math.max(0, Math.min(100, 100 + (x / w) * 100))
}

// Continue from wherever the liquid is now to `target`%: freeze the running animation's current value
// into the inline style, stop it, and animate from there (implicit start keyframe = current position)
function flowTo(el, target, duration, easing) {
  for (const a of el.getAnimations()) {
    try { a.commitStyles() } catch { el.style.transform = getComputedStyle(el).transform }
    a.cancel()
  }
  return el.animate([{ transform: `translateX(${target - 100}%)` }], { duration, easing, fill: 'forwards' })
}

export default memo(function LoadingScreen({ onReady, isModelRendered }) {
  const { progress, active } = useProgress()
  const [complete, setComplete] = useState(false)
  const completeRef = useRef(false)
  completeRef.current = complete

  // Take over the HTML loader: one continuous flow toward SOFT_CAP by the estimated time, then a slow creep
  useEffect(() => {
    const liquid = document.querySelector('.boot-liquid')
    if (!liquid) return
    const duration = estimateLoadEndMs() - performance.now()
    const main = flowTo(liquid, SOFT_CAP, duration, 'cubic-bezier(0.25, 0.55, 0.35, 1)')
    main.onfinish = () => {
      if (!completeRef.current) flowTo(liquid, HARD_CAP, CREEP_MS, 'cubic-bezier(0.2, 0.6, 0.3, 1)')
    }
  }, [])

  // Progress for assistive tech, a few times a second
  useEffect(() => {
    const loader = document.querySelector('.boot-loader'), liquid = loader?.querySelector('.boot-liquid')
    if (!liquid) return
    loader.setAttribute('aria-valuemin', '0')
    loader.setAttribute('aria-valuemax', '100')
    const id = setInterval(() => loader.setAttribute('aria-valuenow', String(Math.round(readFill(liquid)))), 250)
    return () => clearInterval(id)
  }, [])

  // Main loading completion logic
  // document.fonts.ready can hang forever on iOS Safari in certain conditions,
  // so we race it against a timeout to guarantee the loading screen always dismisses.
  useEffect(() => {
    let isMounted = true
    // Without 3D (see support3d.js) there are no 3D files to wait for
    if (((progress === 100 && !active) || !has3D) && isModelRendered && !complete) {
      const fontTimeout = new Promise((resolve) => setTimeout(resolve, 3000))
      Promise.race([document.fonts.ready, fontTimeout]).then(() => {
        if (isMounted) setComplete(true)
      })
    }
    return () => { isMounted = false }
  }, [progress, active, isModelRendered, complete])

  // Once complete: glide to full, then fade the loader out and remove it.
  // (Kept in its own effect so the completion effect re-running can't cancel these timers.)
  useEffect(() => {
    if (!complete) return
    const loader = document.querySelector('.boot-loader'), liquid = loader?.querySelector('.boot-liquid')
    // The further the liquid still has to go, the longer the glide, so a fast load flows into place
    // instead of snapping to full (Safari may report a stale position, so this errs toward longer)
    const left = liquid ? 100 - readFill(liquid) : 0
    const glideMs = Math.round(Math.min(FILL_MAX_MS, FILL_MS + left * 11))
    if (liquid) flowTo(liquid, 100, glideMs, 'cubic-bezier(0.3, 0.7, 0.3, 1)')
    loader?.setAttribute('aria-valuenow', '100')
    let removeTimer
    const fadeTimer = setTimeout(() => {
      onReady()
      if (loader) {
        loader.style.transition = `opacity ${FADE_MS}ms ease-out`
        loader.style.opacity = '0'
        removeTimer = setTimeout(() => loader.remove(), FADE_MS + 100)
      }
    }, glideMs)
    return () => { clearTimeout(fadeTimer); clearTimeout(removeTimer) }
  }, [complete, onReady])

  return null
})
