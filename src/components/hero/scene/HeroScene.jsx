import { Suspense, useEffect, useRef, lazy, memo } from 'react'
import { Canvas, useThree, useFrame } from '@react-three/fiber'
import { Environment, useEnvironment, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
const Node1Model = lazy(() => import('./Node1Model'))
// Dev-only FPS overlay: loaded on demand so `r3f-perf` never ships in the main bundle.
const Perf = lazy(() => import('r3f-perf').then((m) => ({ default: m.Perf })))
import PostProcessing from './PostProcessing'
import StudioLighting from './StudioLighting'
import { MODEL_CONFIG, ENVIRONMENT_CONFIG, CAMERA_CONFIG, GL_CONFIG, LAYER_Z_INDEX, ANIMATION_TIMING, DEBUG_FLAGS } from '../../../config/hero.config'
import { useDiagnostic } from '../DiagnosticContext'
import { useScrollState } from '../ScrollContext'
import { has3D } from './support3d'
import { QUALITY_LEVELS, getQualityLevel, isAdaptive, isLowestQuality, lowerQuality, renderState, useQualityLevel } from './quality'

// Use 4k fallback if high res flag is true (assuming the user might place a 4k version later, defaults to 1k if unchanged)
const activeHDRIPath = DEBUG_FLAGS.useHighResHDRI
  ? ENVIRONMENT_CONFIG.path.replace('1k', '4k')
  : ENVIRONMENT_CONFIG.path

// preload() takes an options object; passing a bare string silently fell back to
// drei's default cube map (/px.png, /nx.png, … → six 404s) and never preloaded the HDRI.
if (has3D) useEnvironment.preload({ files: activeHDRIPath })
// Preload the model here (not inside the lazily-imported Node1Model chunk) so its download
// starts with the main bundle instead of waiting for that chunk to arrive first.
if (has3D) useGLTF.preload(MODEL_CONFIG.path)

/* ── Frame pacing ──
   On high-refresh screens (120/144 Hz+) the post-processing chain often can't finish
   inside one refresh, so frames land unevenly (7 ms, 14 ms, 21 ms…) and motion judders
   even at a decent average fps. Instead we render every Nth refresh at a steady rate
   (~60–80 fps). Steady pacing looks smoother than a higher but uneven rate. 60 Hz screens
   (N = 1) render every refresh exactly as before. Nothing about the image itself changes.
   Every animation is delta/clock-based, so it advances correctly at any frame rate. */
const TARGET_FPS = 72

/* Android only: a phone averaging under 50 fps is stepped down one quality level at a time (quality.js).
   If even the lowest level can't hold it, frames are paced at a steady 30 fps, which looks smoother
   than an uneven 35–45. */
const SLOW_FRAME_MS = 20
const VERY_SLOW_FRAME_MS = 45 // drops two levels at once
const SAMPLE_MS = 500          // speed is judged over windows this long; two slow ones in a row lower the quality
const STEADY_MS = 1000 / 30

/* While the model is hidden (Stories, Team, Footer, or an open overlay) the canvas is empty, yet every
   post-processing pass would still run each frame. Rendering pauses once it's hidden and the damped
   lights and reflections behind it have had time to settle. It resumes only when the model is needed
   again: restarting it between two screens without the model made their fades stutter on phones. */
const SETTLE_MS = 3000

function FramePacer() {
  const advance = useThree((s) => s.advance)
  const { activeScreen = 0, isContactOpen = false } = useScrollState() || {}
  const hideWanted = activeScreen >= 3 || isContactOpen
  const hiddenSinceRef = useRef(null)
  useEffect(() => {
    hiddenSinceRef.current = hideWanted ? performance.now() : null
  }, [hideWanted])

  useEffect(() => {
    const intervals = []
    let raf = 0
    let prev = 0
    let lastRender = 0
    let samples = []
    let sampledMs = 0
    let judgeFrom = 0
    let slowWindows = 0
    let steady = false

    // Called with the time between two drawn frames
    const checkSpeed = (ms) => {
      if (ms > 250) return // one-off hitch (tab switch, shader compile), not a slow GPU
      samples.push(ms)
      sampledMs += ms
      if (sampledMs < SAMPLE_MS || samples.length < 5) return
      // Average without the slowest 10%, so a few hitches don't count against a fast phone
      const kept = samples.sort((a, b) => a - b).slice(0, Math.ceil(samples.length * 0.9))
      const average = kept.reduce((a, b) => a + b, 0) / kept.length
      samples = []
      sampledMs = 0
      slowWindows = average > SLOW_FRAME_MS ? slowWindows + 1 : 0
      if (slowWindows < 2) return
      slowWindows = 0
      if (isLowestQuality()) steady = true
      else lowerQuality(average > VERY_SLOW_FRAME_MS ? 2 : 1)
    }

    const loop = (t) => {
      raf = requestAnimationFrame(loop)
      if (prev) {
        intervals.push(t - prev)
        if (intervals.length > 30) intervals.shift()
      }
      prev = t
      if (hiddenSinceRef.current !== null && renderState.modelHidden && performance.now() - hiddenSinceRef.current > SETTLE_MS) {
        lastRender = 0
        return
      }
      // Median refresh interval (robust to the occasional long frame)
      const vsync = intervals.length >= 10
        ? [...intervals].sort((a, b) => a - b)[intervals.length >> 1]
        : 1000 / 60
      const every = Math.max(1, Math.round(1000 / vsync / TARGET_FPS))
      // Half-refresh tolerance absorbs normal timestamp jitter
      const due = steady ? STEADY_MS - 6 : every * vsync - vsync / 2
      if (t - lastRender >= due) {
        // Judge speed only from shortly after the loader is gone (starting up makes frames late on any phone)
        if (isAdaptive && !steady && lastRender && !renderState.modelHidden) {
          if (judgeFrom) { if (t > judgeFrom) checkSpeed(t - lastRender) }
          else if (!document.querySelector('.boot-loader')) judgeFrom = t + 600
        }
        lastRender = t
        advance(t / 1000)
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [advance])
  return null
}

/* Applies a lowered quality level to the canvas resolution */
const dprForLevel = (level) => Math.min(STATIC_DPR, QUALITY_LEVELS[level].maxDpr)
function QualityDpr() {
  const level = useQualityLevel()
  const setDpr = useThree((s) => s.setDpr)
  useEffect(() => {
    if (level > 0) setDpr(dprForLevel(level))
  }, [level, setDpr])
  return null
}

/* Smoothly interpolates scene.environmentRotation across all axes */
function EnvRotation({ diagHdriRotation }) {
  const { scene } = useThree()
  const scrollState = useScrollState()
  const activeScreen = scrollState ? scrollState.activeScreen : 0

  // Instantly snap to the correct rotation on mount/HMR to prevent spinning from [0,0,0]
  useEffect(() => {
    if (diagHdriRotation) {
      scene.environmentRotation.set(diagHdriRotation.x, diagHdriRotation.y, diagHdriRotation.z)
    } else {
      const targetRot = (ENVIRONMENT_CONFIG.screens && ENVIRONMENT_CONFIG.screens[activeScreen])
        ? ENVIRONMENT_CONFIG.screens[activeScreen].rotation
        : ENVIRONMENT_CONFIG.rotation
      scene.environmentRotation.set(targetRot.x, targetRot.y, targetRot.z)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []) // Empty dependency array ensures this only runs once on mount, preserving the smooth useFrame damping for actual interactions

  useFrame((state, delta) => {
    // If diagnostic UI is actively overriding, snap to it instantly
    if (diagHdriRotation) {
      scene.environmentRotation.set(diagHdriRotation.x, diagHdriRotation.y, diagHdriRotation.z)
      return
    }
    
    // Otherwise, damp towards the active screen's target rotation
    const targetRot = (ENVIRONMENT_CONFIG.screens && ENVIRONMENT_CONFIG.screens[activeScreen])
      ? ENVIRONMENT_CONFIG.screens[activeScreen].rotation
      : ENVIRONMENT_CONFIG.rotation

    const safeDelta = Math.min(delta, 0.1)
    scene.environmentRotation.x = THREE.MathUtils.damp(scene.environmentRotation.x, targetRot.x, 3, safeDelta)
    scene.environmentRotation.y = THREE.MathUtils.damp(scene.environmentRotation.y, targetRot.y, 3, safeDelta)
    scene.environmentRotation.z = THREE.MathUtils.damp(scene.environmentRotation.z, targetRot.z, 3, safeDelta)
  })

  return null
}

/* ── Loading fallback (invisible during initial asset fetching) ──────────── */
function LoadingFallback() {
  return null
}

/* ── WebGL Context Loss Sentinel ── */
/* Safari on iOS aggressively kills WebGL contexts under memory pressure.
   If the context is lost, we fire onModelReady so the loading screen can
   still dismiss rather than hanging forever. */
function ContextLossHandler({ onModelReady }) {
  const { gl } = useThree()

  useEffect(() => {
    const canvas = gl.domElement
    const handleLoss = (e) => {
      e.preventDefault()
      console.error('[WebGL] Context lost on Safari/iOS — forcing model ready to dismiss loading screen.')
      if (onModelReady) onModelReady()
    }
    canvas.addEventListener('webglcontextlost', handleLoss, false)
    return () => canvas.removeEventListener('webglcontextlost', handleLoss)
  }, [gl, onModelReady])

  return null
}

/* ── Static DPR Heuristic Calculation ── */
const getStaticDPR = () => {
  if (typeof window === 'undefined') return 1

  const dpr = window.devicePixelRatio || 1
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)
  const isIOS = /iPhone|iPad/i.test(navigator.userAgent)
  const cores = navigator.hardwareConcurrency || 4

  if (!isMobile) {
    // Attempt to detect integrated graphics to clamp DPR for performance
    let probeGl = null
    try {
      const canvas = document.createElement('canvas')
      // MUST request high-performance to ensure we don't accidentally evaluate the motherboard's integrated graphics instead of the dedicated GPU!
      const gl = canvas.getContext('webgl', { powerPreference: 'high-performance' }) || canvas.getContext('experimental-webgl', { powerPreference: 'high-performance' })
      probeGl = gl
      if (gl) {
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
        if (debugInfo) {
          const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL).toLowerCase()
          // Flag common weak integrated GPUs (Intel HD/UHD/Iris, basic AMD Radeon Graphics APUs).
          // Exclude dedicated AMD cards that usually contain 'rx', 'pro', or 'xt'.
          const isIntegrated = renderer.includes('intel') || 
                               renderer.includes('uhd') || 
                               renderer.includes('iris') || 
                               (renderer.includes('amd') && renderer.includes('radeon') && renderer.includes('graphics') && !renderer.match(/rx|pro|xt/))
          
          if (isIntegrated) {
            console.log('[DPR Heuristic] Integrated GPU detected:', renderer, '-> Clamping DPR to 1.0')
            return Math.min(dpr, 1.0)
          } else {
            console.log('[DPR Heuristic] Dedicated/High-end GPU detected:', renderer, '-> Boosting DPR to 2.0 for supersampling')
            // For dedicated GPUs, we force a minimum of 2.0 DPR to guarantee Retina-quality supersampling 
            // on standard 1080p/1440p desktop monitors (which usually have a native DPR of 1.0)
            return Math.max(2.0, dpr)
          }
        }
      }
    } catch {
      // Fail silently and fallback
    } finally {
      // Release the throwaway probe context right away (runs on every return path above).
      // Otherwise it lingers alongside the real scene context and holds GPU memory, which
      // matters most on Safari, where memory pressure triggers WebGL context loss.
      probeGl?.getExtension('WEBGL_lose_context')?.loseContext()
    }
    
    // Fallback if detection fails: guarantee at least 1.5 for desktops, up to 2.0
    return Math.max(1.5, Math.min(dpr, 2.0))
  }

  if (isIOS) {
    // High-end iPhones usually have strong GPUs
    return Math.min(dpr, 2.0)
  }

  // Android: starting point from logical cores. Budget phones often have 8 cores too, so weak GPUs are
  // caught separately (see quality.js)
  if (cores >= 8) {
    return Math.min(dpr, 2.0)
  } else if (cores >= 6) {
    // Mid-range Android
    return Math.min(dpr, 1.5)
  } else {
    // Low-end Android
    return Math.min(dpr, 1.25)
  }
}

const STATIC_DPR = getStaticDPR()

/*
 * Layer 4 (z-40): HeroScene (React Three Fiber)
 * Contains ONLY: GLB model, Camera, Studio lights, HDRI environment,
 * Contact shadows, and Post-processing.
 * Canvas background strictly remains transparent to reveal atmospheric layers 0-3.
 */
export default memo(function HeroScene({ startAnimations, onModelReady }) {
  const diag = useDiagnostic()

  const activeToneMapping = DEBUG_FLAGS.toneMapping === 'AgX' 
    ? THREE.AgXToneMapping 
    : THREE.ACESFilmicToneMapping

  return (
    <div
      className="absolute inset-0 w-full h-full"
      style={{
        zIndex: LAYER_Z_INDEX.heroScene,
      }}
    >
      <Canvas
        id="scene-canvas"
        // Rendering is driven by <FramePacer /> below (steady pacing on high-refresh screens)
        frameloop="never"
        shadows={{ type: THREE.PCFSoftShadowMap }}
        // Set once from device capability; only slow Android phones lower it later (<QualityDpr />)
        dpr={DEBUG_FLAGS.forceFixedDPR ? 2.0 : dprForLevel(getQualityLevel())}
        camera={CAMERA_CONFIG}
        gl={{ ...GL_CONFIG, toneMapping: activeToneMapping }}
        style={{ background: 'transparent' }}
      >
        {diag?.showPerf && <Suspense fallback={null}><Perf position="top-left" /></Suspense>}
        <FramePacer />
        <QualityDpr />
        {/* Detect WebGL context loss (Safari/iOS) and unblock loading screen */}
        <ContextLossHandler onModelReady={onModelReady} />
        {/* Blender-matched HDRI orientation with smooth scroll interpolation */}
        <EnvRotation diagHdriRotation={diag?.hdriRotation} />

        {/* Studio illumination and statically baked contact shadows */}
        <StudioLighting />

        <Suspense fallback={<LoadingFallback />}>
          {/* background={false} ensures dark atmosphere remains unbrightened */}
          {(diag ? diag.enableHDRI : true) && (
            <Environment
              files={activeHDRIPath}
              background={false}
              environmentIntensity={ENVIRONMENT_CONFIG.intensity}
            />
          )}

          <Node1Model startAnimations={startAnimations} onModelReady={onModelReady} />
        </Suspense>

        <PostProcessing />
      </Canvas>
    </div>
  )
})

