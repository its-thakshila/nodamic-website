import { useRef, useEffect, useState, useMemo, memo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { MODEL_CONFIG, ANIMATION_TIMING, BREAKPOINTS } from '../../../config/hero.config'
import { useDiagnostic } from '../DiagnosticContext'
import { useScrollState } from '../ScrollContext'
import { renderState } from './quality'


// Longest time a screen transition may advance in one frame (steady 30 fps still runs at full speed)
const MAX_MOTION_STEP = 1 / 28

/* ─── Lerp helper ─────────────────────────────────────────────────────────── */
function lerp(a, b, t) {
  return a + (b - a) * t
}

/* ─── Easing Functions ────────────────────────────────────────────────────── */
function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

function easeInOutSine(x) {
  return -(Math.cos(Math.PI * x) - 1) / 2
}

function easeOutExpo(x) {
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x)
}

/* ─── Radial Halo Texture Generator ───────────────────────────────────────── */
function createHaloTexture() {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
  grad.addColorStop(0.25, 'rgba(255, 255, 255, 0.55)')
  grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.12)')
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

/* ─── Static Material Colors (Eliminates GC allocations inside useFrame) ──── */
const LED_COLOR_ON = new THREE.Color('#ffffff')
const LED_COLOR_OFF = new THREE.Color('#121212')
const LED_EMISSIVE_ON = new THREE.Color(MODEL_CONFIG.materials.emissiveColor)
const LED_EMISSIVE_OFF = new THREE.Color('#000000')
const HOVER_EMISSIVE_COLOR = new THREE.Color('#ffffff')

export default memo(function Node1Model({ startAnimations, onModelReady }) {
  const diag = useDiagnostic()
  const { activeScreen, isContactOpen = false } = useScrollState() || { activeScreen: 0 }
  const [isOn, setIsOn] = useState(true)
  const timerRef = useRef(null)

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (!isOn) {
      timerRef.current = setTimeout(() => {
        setIsOn(true)
        timerRef.current = null
      }, 5000)
    }
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isOn])

  // Refs for custom drag-to-rotate interaction on Screen 2
  const activeScreenRef = useRef(activeScreen)
  useEffect(() => {
    activeScreenRef.current = activeScreen
  }, [activeScreen])

  const dragStateRef = useRef({
    isDragging: false,
    startX: 0,
    targetDragRot: 0,
    currentDragRot: 0
  })

  useEffect(() => {
    const handlePointerDown = (e) => {
      if (activeScreenRef.current !== 2) return
      dragStateRef.current.isDragging = true
      dragStateRef.current.startX = e.clientX ?? (e.touches ? e.touches[0].clientX : 0)
    }

    const handlePointerMove = (e) => {
      if (!dragStateRef.current.isDragging || activeScreenRef.current !== 2) return
      const currentX = e.clientX ?? (e.touches ? e.touches[0].clientX : 0)
      const deltaX = currentX - dragStateRef.current.startX

      // Map screen width to a full 360 degree rotation (Math.PI * 2)
      // Dragging right rotates positive, dragging left rotates negative
      dragStateRef.current.targetDragRot += (deltaX / window.innerWidth) * Math.PI * 2
      dragStateRef.current.startX = currentX
    }

    const handlePointerUp = () => {
      dragStateRef.current.isDragging = false

      // Calculate the nearest multiple of 2*PI to avoid unwinding multiple full rotations
      const currentRot = dragStateRef.current.currentDragRot
      const closestReset = Math.round(currentRot / (Math.PI * 2)) * (Math.PI * 2)
      dragStateRef.current.targetDragRot = closestReset
    }

    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerUp)

    // Touch fallbacks
    window.addEventListener('touchstart', handlePointerDown, { passive: true })
    window.addEventListener('touchmove', handlePointerMove, { passive: true })
    window.addEventListener('touchend', handlePointerUp)
    window.addEventListener('touchcancel', handlePointerUp)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
      window.removeEventListener('touchstart', handlePointerDown)
      window.removeEventListener('touchmove', handlePointerMove)
      window.removeEventListener('touchend', handlePointerUp)
      window.removeEventListener('touchcancel', handlePointerUp)
    }
  }, [])

  const outerGroupRef = useRef()
  const groupRef = useRef()

  const { scene: originalScene } = useGLTF(MODEL_CONFIG.path)
  const scene = useMemo(() => originalScene.clone(true), [originalScene])

  const rotation = useRef({ x: 0, y: 0 })
  const { pointer, size, gl, camera } = useThree()

  const isMobile = size.width < BREAKPOINTS.lg

  // High-performance animation references and current state tracking (zero React re-renders)
  const switchMeshRef = useRef(null)
  const ledMeshRef = useRef(null)
  const ledMaterialRef = useRef(null)
  const haloMaterialRef = useRef(null)
  const materialsRef = useRef([])
  // Invisible hit-zone box — direct child of the Switch_Head mesh.
  // Inherits all position.z mutations automatically; no per-frame tracking required.
  const hitZoneRef = useRef(null)
  const animValues = useRef({
    switchZ: 0,
    emissive: MODEL_CONFIG.materials.emissiveIntensity,
    haloOpacity: 0.85,
    modelOpacity: 1.0,
  })

  // Load intro animation — starts at offset from baseRotation, decays to zero after a short delay
  // Initial: y: 0.5, z: -0.48  →  Target: y: 0.38, z: -0.4  (deltas: y +0.12, z -0.08)
  const introRef = useRef({
    startTime: null,
    started: false,
    startY: 0.5 - MODEL_CONFIG.baseRotation.y,
    startZ: -0.48 - MODEL_CONFIG.baseRotation.z,
    startScale: 0.72,
    yOffset: 0.5 - MODEL_CONFIG.baseRotation.y,
    zOffset: -0.48 - MODEL_CONFIG.baseRotation.z,
    scale: 0.72,
  })

  const screenTransitionRef = useRef({
    elapsed: 0,
    isTransitioning: false,
    duration: 2.0,
    lastScreen: 0,
    fromScreen: 0,
    startRot: { x: 0, y: 0, z: 0 },
    startPos: [0, 0, 0],
    startOffset: { x: 0, y: 0 },
    startScale: 1.0,
    isSpin: false
  })

  // Helper to inject our cinematic screen-door fade shader
  const injectFadeShader = (mat, isAcrylic) => {
    mat.onBeforeCompile = (shader) => {
      mat.userData.shader = shader
      shader.uniforms.uFade = { value: 1.0 }

      const bayerFunction = `
        uniform highp float uFade;
        highp float bayerDither8x8(highp vec2 p) {
          highp vec2 P1 = mod(p, 2.0);
          highp vec2 P2 = mod(floor(0.5 * p), 2.0);
          highp vec2 P3 = mod(floor(0.25 * p), 2.0);
          highp float b2_1 = mod(3.0 * P1.y + 2.0 * P1.x, 4.0);
          highp float b2_2 = mod(3.0 * P2.y + 2.0 * P2.x, 4.0);
          highp float b2_3 = mod(3.0 * P3.y + 2.0 * P3.x, 4.0);
          return (16.0 * b2_1 + 4.0 * b2_2 + b2_3) / 64.0;
        }
      `
      shader.fragmentShader = bayerFunction + '\n' + shader.fragmentShader

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        #include <dithering_fragment>
        if (uFade < 0.999) {
          highp float bayer = bayerDither8x8(floor(gl_FragCoord.xy));
          if (uFade <= bayer) discard;
        }
        `
      )

      if (isAcrylic) {
        // Disable sharp specular reflections from physical lights on the acrylic plate
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <aomap_fragment>',
          `
          #include <aomap_fragment>
          reflectedLight.directSpecular = vec3(0.0);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularDirect = vec3(0.0);
          #endif
          `
        )
      }
    }
  }

  const INTRO_DELAY = ANIMATION_TIMING.introDelay  // seconds before the settle animation begins

  // For mobile, we no longer shift the 3D position to avoid breaking reflections/lighting.
  // Instead, 3D position remains locked to the screen's base configuration, and 
  // we apply a 2D viewport offset to the camera in useFrame.
  const activePosition = useMemo(() => {
    // Determine the base position based on current active screen
    const screenConfig = MODEL_CONFIG.screens ? MODEL_CONFIG.screens[activeScreen] : MODEL_CONFIG
    return screenConfig.position
  }, [activeScreen])

  // Compute bounding box from original unmodified scene
  const { normScale, centerOffset } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(originalScene)
    const sz = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(sz)
    box.getCenter(center)
    const maxAxis = Math.max(sz.x, sz.y, sz.z)

    // Only perform static normalization here. Responsive scaling is handled smoothly in useFrame.
    return { normScale: MODEL_CONFIG.targetSize / maxAxis, centerOffset: center }
  }, [originalScene])

  /* ── Apply normalization + luxury product photography materials ── */
  useEffect(() => {
    if (!scene) return

    const { materials } = MODEL_CONFIG
    materialsRef.current = []


    scene.traverse((child) => {
      if (child.name === '__switch_hit__') return

      const rawName = child.name || ''
      const meshName = rawName.toLowerCase()
      const normalizedName = meshName.replace(/_/g, ' ')

      // Record direct references to interactive switch toggle & LED indicator without altering GLB hierarchy
      if (rawName === 'Switch Head' || rawName === 'Switch_Head' || normalizedName.includes('switch head')) {
        switchMeshRef.current = child

        // Attach a single invisible hit-zone box as a DIRECT CHILD of the Switch_Head mesh.
        // As a child, it automatically inherits the parent's position.z animation — no tracking needed.
        child.geometry.computeBoundingBox()
        const bb = child.geometry.boundingBox

        // The Switch_Head mesh contains hidden internal geometry extending to the right (+X).
        // We crop the hit zone to manually match only the exposed knob on the left.
        const sh = bb.max.y - bb.min.y
        const sd = bb.max.z - bb.min.z

        // The exposed knob is strictly on the left edge.
        // MANUALLY ADJUST THIS MULTIPLIER (e.g., 0.6 to 0.8) to shrink or expand the length of the hitbox!
        const sw = sh * 0.4

        // Center Y and Z normally using the full bounds
        const cy = (bb.max.y + bb.min.y) / 2
        const cz = (bb.max.z + bb.min.z) / 2

        // Anchor the X center strictly to the left edge (min.x) where the knob is exposed
        const cx = bb.min.x + (sw / 2)

        // Only pad the Y and Z axes for easier clicking, keep X strictly cropped
        const hitGeo = new THREE.BoxGeometry(sw, sh * 1.2, sd * 1.2)
        const hitMat = new THREE.MeshBasicMaterial({ visible: false, depthWrite: false, side: THREE.DoubleSide })
        const hitZone = new THREE.Mesh(hitGeo, hitMat)
        hitZone.name = '__switch_hit__'

        // Position at the newly cropped geometry center in Switch_Head local space.
        hitZone.position.set(cx, cy, cz)
        hitZoneRef.current = hitZone

        child.add(hitZone)   // child of the mesh, NOT the scene
      }
      if (rawName === 'LED' || (child.isMesh && normalizedName.includes('led'))) {
        ledMeshRef.current = child
      }

      if (child.isMesh && child.material) {
        // Disable raycasting strictly on imported product geometry while leaving it enabled for our __switch_hit__ box
        if (child.name !== '__switch_hit__') {
          child.raycast = () => null
        }

        let mat = child.material
        const matName = (mat.name || '').toLowerCase()

        // Remove baked environment maps so dynamic studio HDRI drives reflections
        if ('envMap' in mat) mat.envMap = null

        const isAcrylic = meshName.includes('acrylic') || matName.includes('acrylic') ||
          meshName.includes('plate') || matName.includes('plate')
        const isLED = meshName.includes('led') || matName.includes('led') ||
          meshName.includes('light') || matName.includes('light') ||
          meshName.includes('indicator') || meshName.includes('dot') || meshName.includes('glow')

        if (isAcrylic) {
          if (diag && diag.useStandardMaterial && mat.isMeshPhysicalMaterial) {
            const stdMat = new THREE.MeshStandardMaterial({
              color: mat.color,
              roughness: mat.roughness,
              metalness: mat.metalness,
              map: mat.map
            })
            child.material = stdMat
            mat = stdMat
          }

          // STRICTLY apply glossy tempered glass overrides ONLY to the 'Acrylic Plate'
          if (mat.roughness !== undefined) {
            const floorRoughness = materials.acrylicRoughness ?? 0.02
            mat.roughness = Math.max(floorRoughness, mat.roughness * materials.roughnessMultiplier)
          }
          if (mat.metalness !== undefined) {
            mat.metalness = Math.max(mat.metalness, materials.metalnessFloor)
          }
          if ('clearcoat' in mat || mat.isMeshPhysicalMaterial) {
            mat.clearcoat = materials.clearcoat
            mat.clearcoatRoughness = materials.clearcoatRoughness
          }

          // Shader injection is handled centrally now
        } else if (!isLED) {
          // For BlackPLA, BlackPLA Dark, Brass Terminal: preserve exact authored roughness & metalness!
        }

        child.castShadow = true
        child.receiveShadow = true

        if (isLED) {
          mat.emissive = new THREE.Color(materials.emissiveColor)
          mat.emissiveIntensity = animValues.current.emissive
          mat.toneMapped = false
          ledMaterialRef.current = mat
        }

        // Diagnostic override: Force BasicMaterial for EVERYTHING
        if (diag && diag.useBasicMaterial) {
          const basicMat = new THREE.MeshBasicMaterial({
            color: isLED ? materials.emissiveColor : mat.color || 0x888888,
            map: mat.map || null
          })
          child.material = basicMat
          if (isLED) {
            ledMaterialRef.current = basicMat
          }
          basicMat.userData.originalOpacity = basicMat.opacity !== undefined ? basicMat.opacity : 1.0
          basicMat.userData.originalTransparent = basicMat.transparent
          injectFadeShader(basicMat, isAcrylic)
          materialsRef.current.push(basicMat)
        } else {
          mat.userData.originalOpacity = mat.opacity !== undefined ? mat.opacity : 1.0
          mat.userData.originalTransparent = mat.transparent
          injectFadeShader(mat, isAcrylic)
          materialsRef.current.push(mat)
          mat.needsUpdate = true
        }
      }
    })

    // Compile shaders and materials before first render.
    // On Safari/WebKit, gl.compile() with complex onBeforeCompile shaders can
    // freeze the main thread, so we wrap it safely and skip on failure.
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent)
    console.log('[DEBUG] Node1Model.jsx: Entering gl.compile(), isSafari:', isSafari)
    try {
      if (!isSafari) {
        // On non-Safari browsers, pre-compile to eliminate first-frame jank
        gl.compile(scene, camera)
        console.log('[DEBUG] Node1Model.jsx: gl.compile() completed successfully.')
      } else {
        console.log('[DEBUG] Node1Model.jsx: Skipping gl.compile() on Safari to prevent freeze.')
      }
    } catch (error) {
      console.error('[DEBUG] Node1Model.jsx: gl.compile() threw an exception:', error)
    }

    // Notify the parent that the model's assets and materials are ready
    if (onModelReady) {
      console.log('[DEBUG] Node1Model.jsx: Calling onModelReady via setTimeout(0)')
      // Use a micro-delay to let React commit the tree
      setTimeout(onModelReady, 0)
    } else {
      console.log('[DEBUG] Node1Model.jsx: onModelReady is undefined.')
    }
  }, [scene, JSON.stringify(MODEL_CONFIG.materials)])

  /* ── Attach soft ambient LED Halo sprite ── */
  useEffect(() => {
    const ledMesh = ledMeshRef.current
    if (!ledMesh) return
    const texture = createHaloTexture()
    if (!texture) return

    const material = new THREE.SpriteMaterial({
      map: texture,
      color: new THREE.Color(MODEL_CONFIG.materials.emissiveColor),
      transparent: true,
      opacity: animValues.current.haloOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
    haloMaterialRef.current = material
    const sprite = new THREE.Sprite(material)

    ledMesh.geometry.computeBoundingBox()
    const center = new THREE.Vector3()
    ledMesh.geometry.boundingBox.getCenter(center)

    sprite.position.copy(center)
    sprite.scale.set(0.55, 0.55, 1)
    ledMesh.add(sprite)

    return () => {
      ledMesh.remove(sprite)
      material.dispose()
      texture.dispose()
      haloMaterialRef.current = null
    }
  }, [scene])

  /* ── Animation loop (60 FPS interpolation without React re-renders) ── */
  useFrame((state, delta) => {
    if (!groupRef.current) return

    // Cap delta to prevent massive jumps after browser tab switches or heavy load (max 20fps equivalent step)
    const safeDelta = Math.min(delta, 0.05)

    // 1. High-performance rotation drift
    const sensitivityMultiplier = Math.max(1.0, Math.min(3.0, 1920 / size.width))

    // Desktop and landscape/tablet rely on absolute pointer position tracking.
    // On small portrait phone screens, we lock the rotation to zero so touch dragging doesn't move the model.
    const isSmallPortrait = size.width < 768 && size.height > size.width

    // Increase vertical tilt range when actively dragging on Screen 2
    const dragTiltMultiplier = (dragStateRef.current.isDragging && activeScreen === 2) ? 2.5 : 1.0

    const targetX = isSmallPortrait ? 0 : -pointer.y * MODEL_CONFIG.mouseSensitivity.y * sensitivityMultiplier * dragTiltMultiplier
    const targetY = isSmallPortrait ? 0 : pointer.x * MODEL_CONFIG.mouseSensitivity.x * sensitivityMultiplier

    rotation.current.x = lerp(rotation.current.x, targetX, MODEL_CONFIG.lerpFactor)
    rotation.current.y = lerp(rotation.current.y, targetY, MODEL_CONFIG.lerpFactor)

    // Intro load animation — smoothly driven by absolute clock time, totally immune to frame drops!
    const intro = introRef.current
    if (startAnimations) {
      if (intro.startTime === null) {
        intro.startTime = state.clock.elapsedTime + INTRO_DELAY
      }

      if (state.clock.elapsedTime >= intro.startTime && !intro.started) {
        intro.started = true
      }
    }

    if (intro.started) {
      const rawProgress = (state.clock.elapsedTime - intro.startTime) / ANIMATION_TIMING.duration
      const progress = Math.max(0, Math.min(1, rawProgress))
      const ease = easeInOutCubic(progress)

      intro.yOffset = lerp(intro.startY, 0, ease)
      intro.zOffset = lerp(intro.startZ, 0, ease)
      intro.scale = lerp(intro.startScale, 1, ease)
    }

    // Determine target rotation based on the active screen
    const activeBaseRot = (MODEL_CONFIG.screens && MODEL_CONFIG.screens[activeScreen])
      ? MODEL_CONFIG.screens[activeScreen].baseRotation
      : MODEL_CONFIG.baseRotation

    // Smoothly damp the actual rotation towards the target screen rotation
    // We store the current damped rotation directly in the group's rotation (or a ref) to avoid state
    if (groupRef.current) {
      // -------------------------------------------------------------
      // Calculate target 2D Viewport Shifting and Responsive Scale
      // -------------------------------------------------------------
      let targetOffsetX = 0
      let targetOffsetY = 0
      let mobileReduction = 1.0

      const mConfig = activeBaseRot === MODEL_CONFIG.screens?.[activeScreen]?.baseRotation
        ? (MODEL_CONFIG.screens[activeScreen].mobileConfig || MODEL_CONFIG.mobileConfig)
        : MODEL_CONFIG.mobileConfig

      // Desktop composition = ≥1024px wide AND landscape (matches the `dt` Tailwind screen).
      // Portrait screens 1024px+ wide (iPad Pro) use the tablet path. The tablet math is driven by
      // width, so we map them to the width of a same-shaped tablet: a 3:4 screen behaves exactly
      // like the 768×1024 iPad (a scaled copy of that composition); narrower shapes map lower.
      const isDesktopLayout = state.size.width >= 1024 && state.size.width >= state.size.height
      const layoutWidth = isDesktopLayout || state.size.width < 1024
        ? state.size.width
        : Math.round(768 * Math.min(1, (state.size.width / state.size.height) / 0.75))
      const forceMobile = mConfig.snapMobileOnPortrait1024 && layoutWidth < 1024 && state.size.height > state.size.width
      const currentWidth = layoutWidth

      // Desktop: the scene is a scaled copy of the 1920×1080 design. The camera's vertical FOV
      // already scales the model with screen height; on screens narrower than 16:9 we zoom the
      // camera out by aspect/(16/9) so the whole composition fits the width instead. The text uses
      // the same rule (CSS var --u), so model and text keep their proportions on every desktop size.
      const targetZoom = isDesktopLayout ? Math.min(1, (state.size.width / state.size.height) / (16 / 9)) : 1
      if (Math.abs(state.camera.zoom - targetZoom) > 1e-4) {
        state.camera.zoom = targetZoom
        state.camera.updateProjectionMatrix()
      }
      const desktopConf = MODEL_CONFIG.screens?.[activeScreen]?.desktop
      // Portrait tablets (≥640px wide, taller than wide — matches the `tp` Tailwind screen) get
      // their own placement: a scaled-up phone composition rather than width-interpolated values.
      const isTabletPortrait = !isDesktopLayout && state.size.width >= 640 && state.size.height > state.size.width
      const tabletConf = MODEL_CONFIG.screens?.[activeScreen]?.tablet

      if (isTabletPortrait && tabletConf) {
        targetOffsetX = (tabletConf.offsetX || 0) * state.size.width
        targetOffsetY = (tabletConf.offsetY || 0) * state.size.height
        mobileReduction = tabletConf.scale ?? 1
      } else if (isDesktopLayout && desktopConf) {
        // Per-screen desktop placement; `narrow` covers screens under 1300px wide AND narrower than
        // 17:10, where screen 3 stacks its feature list under the title (matches the `dtw` screen).
        const isNarrowDesktop = state.size.width < 1300 && state.size.width / state.size.height < 1.7
        const d = (isNarrowDesktop && desktopConf.narrow) ? desktopConf.narrow : desktopConf
        const bandHeight = Math.min(state.size.height, state.size.width * 9 / 16)
        // Offsets are fractions of the 16:9 design band, so ultrawide screens keep the 1920×1080 spacing
        const bandWidth = Math.min(state.size.width, state.size.height * 16 / 9)
        targetOffsetX = (d.offsetX || 0) * bandWidth
        targetOffsetY = (d.offsetY || 0) * bandHeight
        mobileReduction = d.scale ?? 1
        // wideScale: on screens wider than 16:9 (most maximized browser windows land at 1.9–2.2:1 once
        // the browser's toolbars take their share of the height) the text spreads out horizontally up to
        // 2.1:1, leaving more room beside the model, so the model grows toward `wideScale` by 2.1:1.
        // wideOffsetX: the text is width-based, so on wide windows it takes a bigger share of the 16:9
        // band; the model shifts toward `wideOffsetX` to keep clear of the title.
        const wide = Math.min(1, Math.max(0, ((state.size.width / state.size.height) - 16 / 9) / (2.1 - 16 / 9)))
        if (d.wideScale) mobileReduction += (d.wideScale - mobileReduction) * wide
        if (d.wideOffsetX !== undefined) targetOffsetX += (d.wideOffsetX - (d.offsetX || 0)) * bandWidth * wide
        // fitAspect: on screens wider than this aspect the bottom feature row takes a bigger share
        // of the height (e.g. 1024×600, 1280×720), so the model shrinks to stay between it and the header.
        if (d.fitAspect) {
          const fit = Math.min(1, d.fitAspect / (state.size.width / state.size.height))
          mobileReduction *= fit * fit
        }
      } else if (MODEL_CONFIG.debugResponsive && window.__DEBUG_ENABLE) {
        // Tweak Mode (Leva Overrides)
        targetOffsetX = window.__DEBUG_OFFSET_X * state.size.width
        targetOffsetY = window.__DEBUG_OFFSET_Y * state.size.height
        mobileReduction = window.__DEBUG_SCALE
      } else if (mConfig.responsiveKeyframes && mConfig.responsiveKeyframes.length > 0) {
        // 2D Spatial Keyframe Interpolation (Inverse Distance Weighting)
        const frames = mConfig.responsiveKeyframes
        const currentHeight = state.size.height

        let totalWeight = 0
        let weightedOffsetX = 0
        let weightedOffsetY = 0
        let weightedScale = 0
        let exactMatch = null

        for (let i = 0; i < frames.length; i++) {
          const frame = frames[i]
          const dx = currentWidth - frame.width
          // Support legacy 1D keyframes by ignoring height distance if missing
          const dy = currentHeight - (frame.height || currentHeight)

          const distance = Math.sqrt(dx * dx + dy * dy)

          if (distance < 1) { // Exact match threshold
            exactMatch = frame
            break
          }

          // IDW Power = 4 (high decay ensures tighter snapping to nearest keyframes)
          const weight = 1 / Math.pow(distance, 4)
          totalWeight += weight
          weightedOffsetX += frame.offsetX * weight
          weightedOffsetY += frame.offsetY * weight
          weightedScale += frame.scale * weight
        }

        let interpX, interpY, interpScale

        if (exactMatch) {
          interpX = exactMatch.offsetX
          interpY = exactMatch.offsetY
          interpScale = exactMatch.scale
        } else {
          interpX = weightedOffsetX / totalWeight
          interpY = weightedOffsetY / totalWeight
          interpScale = weightedScale / totalWeight
        }

        if (forceMobile) {
          // Portrait snap override (fallback for safety)
          const smallest = [...frames].sort((a, b) => a.width - b.width)[0]
          interpX = smallest.offsetX
          interpY = smallest.offsetY
          interpScale = smallest.scale
        }

        targetOffsetX = interpX * state.size.width
        targetOffsetY = interpY * state.size.height
        mobileReduction = interpScale
      } else {
        // -------------------------------------------------------------
        // Legacy Phase Math (Fallback)
        // -------------------------------------------------------------
        const globalViewConf = MODEL_CONFIG.mobileConfig.viewOffset
        const pConf = mConfig.viewOffset || globalViewConf
        const currentBreakpoint = pConf.breakpoint || globalViewConf.breakpoint

        if (currentWidth < currentBreakpoint) {
          let mobileProgress = Math.max(0, Math.min(1, (currentBreakpoint - currentWidth) / (currentBreakpoint - MODEL_CONFIG.mobileConfig.scale.minBreakpoint)))
          if (forceMobile) mobileProgress = 1.0

          const minOffsetX = pConf.minOffsetX || 0
          const minOffsetY = pConf.minOffsetY || 0
          const currentOffsetX = minOffsetX + ((pConf.maxOffsetX || 0) - minOffsetX) * mobileProgress
          const currentOffsetY = minOffsetY + ((pConf.maxOffsetY || 0) - minOffsetY) * mobileProgress

          targetOffsetX = currentOffsetX * state.size.width
          targetOffsetY = currentOffsetY * state.size.height
        }

        const sConf = mConfig.scale || MODEL_CONFIG.mobileConfig.scale
        const globalSConf = MODEL_CONFIG.mobileConfig.scale
        const currentPhase2Start = sConf.phase2Start || globalSConf.phase2Start

        if (currentWidth < globalSConf.phase1Start && currentWidth >= currentPhase2Start) {
          const progress = (currentWidth - currentPhase2Start) / (globalSConf.phase1Start - currentPhase2Start)
          mobileReduction = sConf.phase1Target + ((1.0 - sConf.phase1Target) * progress)
        } else if (currentWidth < currentPhase2Start) {
          const progress = Math.max(0, Math.min(1, (currentWidth - globalSConf.minBreakpoint) / (currentPhase2Start - globalSConf.minBreakpoint)))
          mobileReduction = sConf.minScale + ((sConf.phase1Target - sConf.minScale) * progress)
        }

        if (forceMobile) {
          mobileReduction = sConf.minScale
        }
      }

      const aspectCompensation = window.innerHeight / state.size.height
      const targetResponsiveScale = aspectCompensation * mobileReduction

      // -------------------------------------------------------------
      // Screen Transition (Ease-In-Out vs Damping)
      // -------------------------------------------------------------
      const trans = screenTransitionRef.current

      // If screen changed, initialize a new transition from EXACTLY where we are right now
      if (activeScreen !== trans.lastScreen) {
        // Use time-based curves for all screen transitions to ensure perfect smoothness on low-end devices
        trans.isTransitioning = true

        const isSpin = (trans.lastScreen === 1 && activeScreen === 2) ||
          (trans.lastScreen === 2 && activeScreen === 1) ||
          (trans.lastScreen === 2 && activeScreen === 3)

        // Give the 2->3 transition a faster duration, keep the others at 2.0s
        trans.duration = (trans.lastScreen === 2 && activeScreen === 3) ? 1.5 : 2.0
        trans.isSpin = isSpin

        trans.elapsed = 0

        trans.startRot = {
          x: groupRef.current.userData.baseRotX ?? activeBaseRot.x,
          y: groupRef.current.userData.baseRotY ?? activeBaseRot.y,
          z: groupRef.current.userData.baseRotZ ?? activeBaseRot.z
        }
        trans.startPos = [
          groupRef.current.userData.posX ?? activePosition[0],
          groupRef.current.userData.posY ?? activePosition[1],
          groupRef.current.userData.posZ ?? activePosition[2]
        ]
        trans.startOffset = {
          x: state.camera.userData.offsetX ?? targetOffsetX,
          y: state.camera.userData.offsetY ?? targetOffsetY
        }
        trans.startScale = groupRef.current.userData.respScale ?? targetResponsiveScale

        trans.fromScreen = trans.lastScreen
        trans.lastScreen = activeScreen
      }

      let currentBaseRotX = activeBaseRot.x
      let currentBaseRotY = activeBaseRot.y
      let currentBaseRotZ = activeBaseRot.z
      let currentPosX = activePosition[0]
      let currentPosY = activePosition[1]
      let currentPosZ = activePosition[2]
      let currentOffsetX = targetOffsetX
      let currentOffsetY = targetOffsetY
      let currentRespScale = targetResponsiveScale

      if (trans.isTransitioning) {
        // Advance by frame time, capped: after a hitch (e.g. the next screen's content being built) the
        // motion continues from where it was instead of jumping ahead to catch up with the clock
        trans.elapsed += Math.min(delta, MAX_MOTION_STEP)
        const rawProgress = trans.elapsed / trans.duration

        if (rawProgress >= 1) {
          trans.isTransitioning = false
        } else {
          // Time-based transition: Cinematic easeInOut for the spin, snappy easeOutExpo (like damping) for others
          let ease = 0
          if (trans.lastScreen === 2 && activeScreen === 3) {
            ease = easeInOutSine(rawProgress) // Mid-range start for 2->3
          } else if (trans.isSpin) {
            ease = easeInOutCubic(rawProgress) // Slow start for 1<->2 spin
          } else {
            ease = easeOutExpo(rawProgress) // Snappy damping-like fallback
          }

          currentBaseRotX = lerp(trans.startRot.x, activeBaseRot.x, ease)
          currentBaseRotY = lerp(trans.startRot.y, activeBaseRot.y, ease)
          currentBaseRotZ = lerp(trans.startRot.z, activeBaseRot.z, ease)

          currentPosX = lerp(trans.startPos[0], activePosition[0], ease)
          currentPosY = lerp(trans.startPos[1], activePosition[1], ease)
          currentPosZ = lerp(trans.startPos[2], activePosition[2], ease)

          currentOffsetX = lerp(trans.startOffset.x, targetOffsetX, ease)
          currentOffsetY = lerp(trans.startOffset.y, targetOffsetY, ease)

          currentRespScale = lerp(trans.startScale, targetResponsiveScale, ease)
        }
      } else {
        // Fallback to the original snappy exponential damping (ease-out)
        const dampRot = THREE.MathUtils.damp
        currentBaseRotX = dampRot(groupRef.current.userData.baseRotX ?? activeBaseRot.x, activeBaseRot.x, 3, safeDelta)
        currentBaseRotY = dampRot(groupRef.current.userData.baseRotY ?? activeBaseRot.y, activeBaseRot.y, 3, safeDelta)
        currentBaseRotZ = dampRot(groupRef.current.userData.baseRotZ ?? activeBaseRot.z, activeBaseRot.z, 3, safeDelta)

        currentPosX = dampRot(groupRef.current.userData.posX ?? activePosition[0], activePosition[0], 3, safeDelta)
        currentPosY = dampRot(groupRef.current.userData.posY ?? activePosition[1], activePosition[1], 3, safeDelta)
        currentPosZ = dampRot(groupRef.current.userData.posZ ?? activePosition[2], activePosition[2], 3, safeDelta)

        currentOffsetX = dampRot(state.camera.userData.offsetX ?? targetOffsetX, targetOffsetX, 3, safeDelta)
        currentOffsetY = dampRot(state.camera.userData.offsetY ?? targetOffsetY, targetOffsetY, 3, safeDelta)

        currentRespScale = dampRot(groupRef.current.userData.respScale ?? targetResponsiveScale, targetResponsiveScale, 3, safeDelta)
      }

      // Save state for interruptions
      groupRef.current.userData.baseRotX = currentBaseRotX
      groupRef.current.userData.baseRotY = currentBaseRotY
      groupRef.current.userData.baseRotZ = currentBaseRotZ
      groupRef.current.userData.posX = currentPosX
      groupRef.current.userData.posY = currentPosY
      groupRef.current.userData.posZ = currentPosZ
      groupRef.current.userData.respScale = currentRespScale
      state.camera.userData.offsetX = currentOffsetX
      state.camera.userData.offsetY = currentOffsetY

      // Custom Drag Rotation for Screen 2 (Applied to World coordinates via Outer Group)
      if (activeScreen === 2) {
        dragStateRef.current.currentDragRot = lerp(dragStateRef.current.currentDragRot, dragStateRef.current.targetDragRot, MODEL_CONFIG.lerpFactor * 1.5)
      } else {
        // Smoothly reset drag rotation when leaving Screen 2 to the closest 2*PI multiple
        const closestReset = Math.round(dragStateRef.current.currentDragRot / (Math.PI * 2)) * (Math.PI * 2)
        dragStateRef.current.targetDragRot = closestReset
        dragStateRef.current.currentDragRot = lerp(dragStateRef.current.currentDragRot, closestReset, MODEL_CONFIG.lerpFactor * 1.5)
      }

      // Apply transformations to the main model (Local axes)
      groupRef.current.rotation.x = currentBaseRotX + rotation.current.x
      groupRef.current.rotation.y = currentBaseRotY + rotation.current.y + intro.yOffset
      groupRef.current.rotation.z = currentBaseRotZ + intro.zOffset

      // Ensure groupRef remains centered within outerGroupRef
      groupRef.current.position.set(0, 0, 0)

      // Apply the position and drag spin to the outer wrapper 
      // This ensures it translates first, then spins in-place around the World Y-axis!
      if (outerGroupRef.current) {
        outerGroupRef.current.position.set(currentPosX, currentPosY, currentPosZ)
        outerGroupRef.current.rotation.y = dragStateRef.current.currentDragRot
      }

      if (Math.abs(currentOffsetX) > 0.5 || Math.abs(currentOffsetY) > 0.5) {
        state.camera.setViewOffset(state.size.width, state.size.height, currentOffsetX, currentOffsetY, state.size.width, state.size.height)
      } else {
        if (state.camera.view) state.camera.clearViewOffset()
      }

      // Combine damped responsive scale with the intro animation scale
      groupRef.current.scale.setScalar(currentRespScale * intro.scale)
    }

    // 2. High-performance switch translation & LED behavior damping (~200ms mechanical feel)
    const targetZ = isOn ? 0 : 0.389
    const targetEmissive = isOn ? MODEL_CONFIG.materials.emissiveIntensity : 0
    const targetHaloOpacity = isOn ? 0.85 : 0

    const damp = THREE.MathUtils.damp
    animValues.current.switchZ = damp(animValues.current.switchZ, targetZ, 16, safeDelta)
    animValues.current.emissive = damp(animValues.current.emissive, targetEmissive, 12, safeDelta)
    animValues.current.haloOpacity = damp(animValues.current.haloOpacity, targetHaloOpacity, 12, safeDelta)

    const currentOpacity = animValues.current.modelOpacity

    // Directly mutate Three.js instances without triggering React state changes
    if (switchMeshRef.current) {
      switchMeshRef.current.position.z = animValues.current.switchZ
      // hitZoneRef is a child of switchMeshRef — no separate update needed; it inherits the parent's Z.
    }

    if (ledMaterialRef.current) {
      // Multiply by currentOpacity to kill the bloom glow when the model is actively fading out
      ledMaterialRef.current.emissiveIntensity = animValues.current.emissive * currentOpacity

      // Physically transition base diffuse color between bright lit white and dark unlit bulb
      const targetColor = isOn ? LED_COLOR_ON : LED_COLOR_OFF
      const targetEmissiveColor = isOn ? LED_EMISSIVE_ON : LED_EMISSIVE_OFF
      ledMaterialRef.current.color.lerp(targetColor, 0.15)
      ledMaterialRef.current.emissive.lerp(targetEmissiveColor, 0.15)
    }
    if (haloMaterialRef.current) {
      haloMaterialRef.current.opacity = animValues.current.haloOpacity * animValues.current.modelOpacity
      haloMaterialRef.current.visible = haloMaterialRef.current.opacity > 0.005
    }

    // 3. Cinematic Fade Logic for Screens 3 & 4 (Who's Behind It & Our Stories)
    let targetModelOpacity = activeScreen >= 3 ? 0.0 : 1.0
    const trans = screenTransitionRef.current

    // Explicitly map the opacity to the transition progress timeline
    if (trans.isTransitioning) {
      const rawProgress = Math.max(0, Math.min(1, trans.elapsed / trans.duration))

      // Fading OUT (Scrolling TO Screen 3 or beyond)
      if (activeScreen >= 3 && trans.fromScreen < 3) {
        const fadeStart = 0.30
        const fadeEnd = 0.45
        targetModelOpacity = 1.0 - Math.max(0, Math.min(1, (rawProgress - fadeStart) / (fadeEnd - fadeStart)))
      }
      // Fading IN (Scrolling back to Screen 2)
      else if (trans.fromScreen >= 3 && activeScreen < 3) {
        const fadeStart = 0.10
        const fadeEnd = 0.65
        targetModelOpacity = Math.max(0, Math.min(1, (rawProgress - fadeStart) / (fadeEnd - fadeStart)))
      }
    }

    // Contact overlay: the model dissolves out (and back in on Close) more gently than a screen change
    if (isContactOpen) {
      targetModelOpacity = 0
      animValues.current.contactFade = true
    } else if (animValues.current.contactFade && animValues.current.modelOpacity > targetModelOpacity - 0.01) {
      animValues.current.contactFade = false
    }

    // Smooth out the calculated curve
    animValues.current.modelOpacity = damp(animValues.current.modelOpacity, targetModelOpacity, animValues.current.contactFade ? 5 : 30, safeDelta)
    // Damping only approaches its target, and the 8×8 screen-door dither keeps 1 pixel in 64 visible for
    // any fade value above 0, leaving a faint dot grid. Snap the ends so the model fully leaves/returns,
    // and skip rendering it entirely while it's fully faded out.
    if (animValues.current.modelOpacity < 0.02 && targetModelOpacity === 0) animValues.current.modelOpacity = 0
    if (animValues.current.modelOpacity > 0.995 && targetModelOpacity === 1) animValues.current.modelOpacity = 1
    if (outerGroupRef.current) outerGroupRef.current.visible = animValues.current.modelOpacity > 0
    renderState.modelHidden = animValues.current.modelOpacity === 0

    materialsRef.current.forEach((mat) => {
      // With the screen-door shader, we do NOT change opacity or transparent properties!
      // This guarantees flawless depth sorting and completely eliminates x-ray effects.
      if (mat.userData.shader) {
        mat.userData.shader.uniforms.uFade.value = currentOpacity // Uses the single currentOpacity declaration from above
      }
    })
  })

  /* ── Only our invisible sentinel hit-zones trigger switch interaction ── */
  const isHitZone = (obj) => {
    let curr = obj
    while (curr) {
      if (curr.name === '__switch_hit__') return true
      curr = curr.parent
    }
    return false
  }

  const handleClick = (e) => {
    e.stopPropagation()
    if (isHitZone(e.object)) {
      setIsOn((prev) => !prev)
    }
  }

  const handlePointerMove = (e) => {
    e.stopPropagation()
    if (isHitZone(e.object)) {
      document.body.style.cursor = 'pointer'
      if (switchMeshRef.current?.material && switchMeshRef.current.material.emissiveIntensity === 0) {
        switchMeshRef.current.material.emissive = HOVER_EMISSIVE_COLOR
        switchMeshRef.current.material.emissiveIntensity = 0.06
      }
    } else {
      document.body.style.cursor = 'auto'
      if (switchMeshRef.current?.material && switchMeshRef.current.material.emissiveIntensity !== 0) {
        switchMeshRef.current.material.emissiveIntensity = 0
      }
    }
  }

  const handlePointerOut = (e) => {
    e.stopPropagation()
    document.body.style.cursor = 'auto'
    if (switchMeshRef.current?.material && switchMeshRef.current.material.emissiveIntensity !== 0) {
      switchMeshRef.current.material.emissiveIntensity = 0
    }
  }

  return (
    <group ref={outerGroupRef} dispose={null}>
      <group ref={groupRef}>
        {/* Declaratively apply the centering and normalization scale so it is strictly enforced on frame 1 */}
        <group
          scale={normScale}
          position={[
            -centerOffset.x * normScale,
            -centerOffset.y * normScale,
            -centerOffset.z * normScale
          ]}
        >
          {diag && diag.useBoxGeometry ? (
            <mesh scale={[10, 10, 10]}>
              <boxGeometry />
              <meshStandardMaterial color="#888888" />
            </mesh>
          ) : (
            <primitive
              object={scene}
              onClick={handleClick}
              onPointerMove={handlePointerMove}
              onPointerOut={handlePointerOut}
            />
          )}
        </group>
      </group>
    </group>
  )
})

