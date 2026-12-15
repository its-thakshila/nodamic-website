import { memo, useMemo } from 'react'
import * as THREE from 'three'
import {
  EffectComposer,
  Bloom,
  Vignette,
  HueSaturation,
  BrightnessContrast,
  Noise,
  SMAA,
} from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import { POST_PROCESSING_CONFIG, DEBUG_FLAGS } from '../../../config/hero.config'
import { useDiagnostic } from '../DiagnosticContext'

// Safari's Metal-backed WebGL has issues with HalfFloatType framebuffers under
// heavy multi-pass post-processing. Use UnsignedByteType on Safari to prevent
// silent WebGL context loss that causes the loading screen to hang forever.
const getFrameBufferType = () => {
  if (typeof navigator === 'undefined') return THREE.HalfFloatType
  const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent)
  return isSafari ? THREE.UnsignedByteType : THREE.HalfFloatType
}

const FRAME_BUFFER_TYPE = getFrameBufferType()

// The composer renders the scene into an offscreen buffer, so the canvas's own
// `antialias: true` never applies — without MSAA here, model edges come out jagged
// (worst on integrated GPUs, where DPR is clamped to 1.0). 4× MSAA smooths geometry
// edges only and leaves bloom, grading, grain and vignette untouched.
// Skipped on Safari (extra GPU memory raises its risk of WebGL context loss) and on
// phones/tablets, whose high pixel density already hides most stair-stepping.
const getMultisampling = () => {
  if (typeof navigator === 'undefined') return 0
  const ua = navigator.userAgent
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua)
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(ua)
  return isSafari || isMobile ? 0 : 4
}

const MULTISAMPLING = getMultisampling()

export default memo(function PostProcessing() {
  const { bloom, colorGrade, vignette, noise } = POST_PROCESSING_CONFIG
  const diag = useDiagnostic()

  if (diag && !diag.enablePostProcessing) return null

  return (
    <EffectComposer
      multisampling={MULTISAMPLING}
      disableNormalPass={true}
      frameBufferType={FRAME_BUFFER_TYPE}
      dithering={false}
    >
      {/*
       * Targeted Bloom — luminanceThreshold locked high to strictly target emissive LED dots
       * and bright mirror specular reflections without fogging matte black hardware surfaces.
       */}
      {DEBUG_FLAGS.enableBloom && (
        <Bloom
          intensity={bloom.intensity}
          luminanceThreshold={bloom.luminanceThreshold}
          luminanceSmoothing={bloom.luminanceSmoothing}
          mipmapBlur={true}
          radius={bloom.radius}
        />
      )}

      {/*
       * Monochrome Studio Grading Pass
       * Introduces near-complete monochrome halftones while elevating contrast and luminance
       * to ensure rich dynamic range and liquid reflections rather than flat grayscale.
       */}
      {DEBUG_FLAGS.enableColorGrading && (
        <>
          <HueSaturation
            blendFunction={BlendFunction.NORMAL}
            saturation={colorGrade.saturation}
          />
          <BrightnessContrast
            brightness={colorGrade.brightness}
            contrast={colorGrade.contrast}
          />
        </>
      )}

      {/* Subtle photographic sensor grain texture */}
      {DEBUG_FLAGS.enableNoise && (
        <Noise
          opacity={noise.opacity}
          blendFunction={BlendFunction.OVERLAY}
        />
      )}

      {/* Perimeter vignette anchoring visual focus centrally onto product geometry */}
      {DEBUG_FLAGS.enableVignette && (
        <Vignette
          blendFunction={BlendFunction.MULTIPLY}
          offset={vignette.offset}
          darkness={vignette.darkness}
        />
      )}

      {/* Lightweight Subpixel Morphological Antialiasing to smooth harsh geometric edges.
          Only needed where MSAA is off (Safari/mobile): with MSAA on, SMAA repeats the same
          job and costs about as much again on the GPU (measured ~88 → 60 fps at 1080p on
          Intel UHD), which made frame timing uneven and the model animation judder. */}
      {DEBUG_FLAGS.enableSMAA && MULTISAMPLING === 0 && <SMAA />}
    </EffectComposer>
  )
})

