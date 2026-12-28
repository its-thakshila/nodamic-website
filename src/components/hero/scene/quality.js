import { useSyncExternalStore } from 'react'

/*
 * Adaptive render quality for Android phones.
 * Android ranges from flagships to very weak GPUs, and neither the user agent nor the CPU core count
 * tells them apart (nearly every budget phone has 8 cores). So each phone starts at full quality, or lower
 * if its GPU is a known weak one, and FramePacer steps it down only when frames are really arriving late.
 * Phones that keep up, iPhones/iPads and desktops always stay at level 0: exactly the full look.
 *
 * To compare levels on a phone, open the site with ?quality=0 … ?quality=3 (locks that level).
 */
export const QUALITY_LEVELS = [
  { maxDpr: Infinity, smaa: true },  // 0: full quality
  { maxDpr: 1.5, smaa: true },       // 1: lower 3D resolution, no blur behind the header button (html[data-lite])
  { maxDpr: 1.25, smaa: true },      // 2: lower again
  { maxDpr: 1, smaa: false },        // 3: last resort, also without the edge-smoothing pass
]

const WEAK_GPU = /mali-(4|t|g31|g51|g52|g57)|powervr (rogue|sgx)|adreno \(tm\) ([2-5]\d\d|6[01]\d)\b/i
const STRONG_GPU = /immortalis|xclipse|mali-g(77|78|71\d|72\d)|adreno \(tm\) (7[3-9]\d|8\d\d)\b/i

function readGpuName() {
  let gl = null
  try {
    gl = document.createElement('canvas').getContext('webgl')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return String(gl?.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '')
  } catch {
    return ''
  } finally {
    // Release the throwaway probe context right away
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

const isBrowser = typeof window !== 'undefined'
const forced = isBrowser ? new URLSearchParams(window.location.search).get('quality') : null
const isForced = /^[0-3]$/.test(forced ?? '')
const isAndroid = isBrowser && /Android/i.test(navigator.userAgent)
const gpuName = isAndroid && !isForced ? readGpuName() : ''

// A strong GPU can still be held to 30 fps by battery saver; never take it below level 1 for that
const LOWEST = STRONG_GPU.test(gpuName) ? 1 : QUALITY_LEVELS.length - 1

let level = isForced ? Number(forced) : WEAK_GPU.test(gpuName) ? 2 : 0
const listeners = new Set()

const applyLite = () => { if (isBrowser) document.documentElement.toggleAttribute('data-lite', level > 0) }
applyLite()

export const isAdaptive = isAndroid && !isForced
export const getQualityLevel = () => level
export const isLowestQuality = () => level >= LOWEST

export function lowerQuality(steps = 1) {
  if (level >= LOWEST) return
  level = Math.min(LOWEST, level + steps)
  applyLite()
  listeners.forEach((fn) => fn())
}

const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
export const useQualityLevel = () => useSyncExternalStore(subscribe, getQualityLevel, getQualityLevel)

// Set by Node1Model each frame, read by FramePacer. Plain object: must not trigger React renders.
export const renderState = { modelHidden: false }
