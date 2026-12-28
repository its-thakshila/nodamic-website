import { memo, useRef } from 'react'
import { LAYER_Z_INDEX } from '../../../config/hero.config'
import { useViewportProgress } from '../../../hooks/useViewportProgress'
import { useScrollState } from '../ScrollContext'
import { sampleStops, useBakedBlur } from './bakedBlur'

// The reflection's 115deg gradient, for the one-time phone version. Keep in sync with the CSS below.
const SHEEN = [[0.35, 0, 0, 0, 0], [0.46, 255, 255, 255, 0.35], [0.5, 255, 255, 255, 0.85], [0.54, 255, 255, 255, 0.35], [0.65, 0, 0, 0, 0]]
const SIN = Math.sin(115 * Math.PI / 180), COS = Math.cos(115 * Math.PI / 180)

/*
 * Layer 5 (z-50): ReflectionLayer
 * CSS-only soft diagonal reflections, glass sheen, and extremely subtle moving highlights.
 * Dynamically repositions to stay aligned with the product center across viewports.
 */
export default memo(function ReflectionLayer() {
  const { mobile: progress } = useViewportProgress()
  const scrollState = useScrollState()
  const activeScreen = scrollState ? scrollState.activeScreen : 0
  const isFaded = activeScreen >= 3

  // Interpolate tracking parameters (relative offsets since animation provides base values)
  const left = -35 - (6 * progress)  // -35% -> -41%
  const top = -30 - (10 * progress)  // -30% -> -40%
  const angleOffset = -6 * progress  // 0deg -> -6deg (additive to the base -28deg animation)

  const sheenRef = useRef(null)
  const baked = useBakedBlur(sheenRef, {
    sigma: 110,
    pad: 330,
    key: 'sheen',
    color: (x, y, w, h) => sampleStops(SHEEN, ((x - w / 2) * SIN - (y - h / 2) * COS) / (Math.abs(w * SIN) + Math.abs(h * COS)) + 0.5),
  })

  return (
    <div
      className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden select-none transition-opacity duration-[1500ms] ease-in-out"
      style={{ zIndex: LAYER_Z_INDEX.reflection, opacity: isFaded ? 0 : 0.12, mixBlendMode: 'plus-lighter' }}
      aria-hidden="true"
    >
      {/* Layout wrapper: Handles responsive positioning without CSS animation conflicts */}
      <div
        className="absolute w-[170%] h-[60%] origin-center pointer-events-none"
        style={{
          left: `${left}%`,
          top: `${top}%`,
          transform: `rotate(${angleOffset}deg)`,
        }}
      >
        {/* Animation wrapper: Handles the base rotation and floating effect */}
        <div
          ref={sheenRef}
          className="relative w-full h-full animate-glass-reflection pointer-events-none"
          style={baked ? undefined : {
            background: `
              linear-gradient(
                115deg,
                transparent 0%,
                transparent 35%,
                rgba(255, 255, 255, 0.35) 46%,
                rgba(255, 255, 255, 0.85) 50%,
                rgba(255, 255, 255, 0.35) 54%,
                transparent 65%,
                transparent 100%
              )
            `,
            filter: 'blur(110px)',
          }}
        >
          {baked && <div style={baked} />}
        </div>
      </div>
    </div>
  )
})
