/*
 * Can this browser draw the 3D scene with a graphics chip?
 * Without one, WebGL is either missing or drawn by the processor, which keeps the page busy for many seconds.
 * That's the case for search engines' test browsers, very old computers and some virtual machines: they get
 * still images of the model instead (StillScene.jsx) and none of the 3D is loaded or run.
 *
 * To see that version on any device, open the site with ?still
 */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i

function detect() {
  if (typeof window === 'undefined') return true
  if (new URLSearchParams(window.location.search).has('still')) return false
  let gl = null
  try {
    gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return !SOFTWARE_RENDERER.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)))
  } catch {
    return false
  } finally {
    // Release the throwaway probe context right away
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

export const has3D = detect()
