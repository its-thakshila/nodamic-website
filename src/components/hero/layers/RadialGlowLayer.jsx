import { memo, useRef } from 'react'
import { LAYER_Z_INDEX } from '../../../config/hero.config'
import { useViewportProgress } from '../../../hooks/useViewportProgress'
import { useScrollState } from '../ScrollContext'
import { sampleStops, useBakedBlur } from './bakedBlur'

// The glow's gradient, for the one-time phone version. Keep in sync with the CSS below.
const GLOW = [[0, 255, 255, 255, 0.065], [0.45, 255, 255, 255, 0.02], [0.7, 255, 255, 255, 0.005], [0.9, 0, 0, 0, 0]]
const NONE = [0, 0, 0, 0]

/*
 * Layer 3 (z-30): RadialGlowLayer
 * Soft glow positioned directly behind the product silhouette.
 * Dynamically tracks the product's translation and scaling on smaller viewports.
 */
export default memo(function RadialGlowLayer() {
  const { mobile: progress } = useViewportProgress()
  const scrollState = useScrollState()
  const activeScreen = scrollState ? scrollState.activeScreen : 0
  const isFaded = activeScreen >= 3

  // Interpolate tracking parameters
  const top = 53 - (15 * progress)  // 53% desktop -> 38% mobile
  const left = 50 - (5 * progress)  // 50% desktop -> 45% mobile
  const size = 50 - (14 * progress) // 50vw desktop -> 36vw mobile

  const glowRef = useRef(null)
  const baked = useBakedBlur(glowRef, {
    sigma: 85,
    pad: 255,
    key: size,
    color: (x, y, w, h) => {
      const dx = x - w / 2, dy = y - h / 2
      if (Math.hypot(dx / (w / 2), dy / (h / 2)) > 1) return NONE // round shape
      return sampleStops(GLOW, Math.hypot(dx, dy) / Math.hypot(w / 2, h / 2))
    },
  })

  return (
    <div
      className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden select-none transition-opacity duration-[1500ms] ease-in-out"
      style={{ zIndex: LAYER_Z_INDEX.radialGlow, opacity: isFaded ? 0 : 1, mixBlendMode: 'screen' }}
      aria-hidden="true"
    >
      {/* Layout wrapper: Handles responsive positioning without CSS animation conflicts */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{
          top: `${top}%`,
          left: `${left}%`,
          width: `${size}vw`,
          height: `${size}vw`,
        }}
      >
        {/* Animation wrapper: Handles the blob float effect */}
        <div
          ref={glowRef}
          className="relative w-full h-full max-w-[650px] max-h-[650px] rounded-full pointer-events-none animate-blob-left"
          style={baked ? undefined : {
            background: `
              radial-gradient(
                circle at center,
                rgba(255, 255, 255, 0.065) 0%,
                rgba(255, 255, 255, 0.02) 45%,
                rgba(255, 255, 255, 0.005) 70%,
                transparent 90%
              )
            `,
            filter: 'blur(85px)',
          }}
        >
          {baked && <div style={baked} />}
        </div>
      </div>
    </div>
  )
})
