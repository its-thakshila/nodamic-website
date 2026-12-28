import { useLayoutEffect, useState } from 'react'

/*
 * Phones and tablets: soft light layers drawn once instead of blurred live.
 * The light beam, glow and glass reflection use large CSS blurs. They surround a canvas that changes every
 * frame, so the browser re-blurs them every frame, at up to 3x screen density, which makes the 3D model's
 * motion stutter. Here the same gradient + gaussian blur is computed once into a tiny image and stretched:
 * after such wide blurs there's no fine detail left, so it looks the same.
 * Desktops keep the live CSS version.
 */
const isTouchDevice = typeof navigator !== 'undefined' &&
  (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))

/* CSS-like colour stops [[position, r, g, b, a], …], interpolated premultiplied as browsers do */
function sampleStops(stops, t) {
  if (t <= stops[0][0]) return premultiply(stops[0])
  for (let i = 1; i < stops.length; i++) {
    if (t > stops[i][0]) continue
    const a = premultiply(stops[i - 1]), b = premultiply(stops[i])
    const k = (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0] || 1)
    return a.map((v, c) => v + (b[c] - v) * k)
  }
  return premultiply(stops[stops.length - 1])
}
const premultiply = ([, r, g, b, a]) => [r * a, g * a, b * a, a]

/* Gaussian blur of a w×h RGBA float image, one axis at a time; outside the image is transparent */
function blur(src, w, h, sigma) {
  const radius = Math.ceil(sigma * 3)
  const kernel = Array.from({ length: radius * 2 + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / (2 * sigma * sigma)))
  const sum = kernel.reduce((a, b) => a + b, 0)
  const pass = (input, step, count, lineStep, lines) => {
    const out = new Float32Array(input.length)
    for (let l = 0; l < lines; l++) for (let i = 0; i < count; i++) for (let c = 0; c < 4; c++) {
      let v = 0
      for (let k = Math.max(-radius, -i); k <= Math.min(radius, count - 1 - i); k++) v += input[(l * lineStep + (i + k) * step) * 4 + c] * kernel[k + radius]
      out[(l * lineStep + i * step) * 4 + c] = v / sum
    }
    return out
  }
  return pass(pass(src, 1, w, w, h), w, h, 1, w)
}

/*
 * Bakes a gradient + blur for an element.
 *   color(x, y, width, height) → premultiplied [r, g, b, a] in CSS px (use sampleStops)
 *   mask(x, y, width, height)  → 0–1, applied after the blur (optional)
 *   sigma: the CSS blur() radius; pad: px the blur may spread outside the element
 * Returns null where the live CSS version should be used, else a style for a child of the element.
 */
export function useBakedBlur(ref, { color, mask, sigma, pad = 0, key }) {
  const [style, setStyle] = useState(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!isTouchDevice || !el) return
    const bake = () => {
      const width = el.offsetWidth, height = el.offsetHeight
      if (!width || !height) return
      const cell = Math.max(4, sigma / 5)
      const w = Math.ceil((width + pad * 2) / cell), h = Math.ceil((height + pad * 2) / cell)
      const cw = (width + pad * 2) / w, ch = (height + pad * 2) / h
      const px = new Float32Array(w * h * 4)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const cx = (x + 0.5) * cw - pad, cy = (y + 0.5) * ch - pad
        if (cx < 0 || cy < 0 || cx > width || cy > height) continue
        px.set(color(cx, cy, width, height), (y * w + x) * 4)
      }
      const soft = blur(px, w, h, sigma / ((cw + ch) / 2))
      // Stored at full strength and dimmed with opacity, so faint layers keep smooth steps
      let peak = 0
      for (let i = 3; i < soft.length; i += 4) peak = Math.max(peak, soft[i])
      if (!peak) return
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      const image = ctx.createImageData(w, h)
      for (let i = 0; i < w * h; i++) {
        const a = soft[i * 4 + 3]
        const m = mask ? mask(((i % w) + 0.5) * cw - pad, (Math.floor(i / w) + 0.5) * ch - pad, width, height) : 1
        for (let c = 0; c < 3; c++) image.data[i * 4 + c] = a ? soft[i * 4 + c] / a : 255
        image.data[i * 4 + 3] = Math.round((a / peak) * m * 255)
      }
      ctx.putImageData(image, 0, 0)
      setStyle({ position: 'absolute', inset: -pad, opacity: peak, background: `url(${canvas.toDataURL()}) 0 0 / 100% 100% no-repeat` })
    }
    bake()
    // Rotation or a resized window changes the shape; the address bar sliding doesn't (the page uses svh)
    let timer
    const onResize = () => { clearTimeout(timer); timer = setTimeout(bake, 200) }
    window.addEventListener('resize', onResize, { passive: true })
    return () => { clearTimeout(timer); window.removeEventListener('resize', onResize) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return style
}

export { sampleStops }
