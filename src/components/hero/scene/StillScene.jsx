import { memo, useEffect } from 'react'
import { LAYER_Z_INDEX } from '../../../config/hero.config'
import { useScrollState } from '../ScrollContext'

const src = (shape, screen) => `${import.meta.env.BASE_URL}still/node1-${shape}-${screen + 1}.webp`

/*
 * Stand-in for the 3D scene on browsers without a graphics chip (see support3d.js): transparent stills of the
 * model, captured from the real scene in the pose it has on each of the first three screens. They scale
 * like the 3D model does (landscape: fitted to the 16:9 design area; portrait: filling the screen), and
 * cross-fade between screens.
 */
export default memo(function StillScene({ onModelReady }) {
  const { activeScreen = 0, isContactOpen = false } = useScrollState() || {}

  useEffect(() => { onModelReady?.() }, [onModelReady])

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: LAYER_Z_INDEX.heroScene }} aria-hidden="true">
      {[0, 1, 2].map((screen) => (
        <picture key={screen}>
          <source media="(max-aspect-ratio: 1/1)" srcSet={src('tall', screen)} />
          <img
            src={src('wide', screen)}
            alt=""
            draggable={false}
            className="absolute inset-0 w-full h-full object-contain [@media(max-aspect-ratio:1/1)]:object-cover transition-opacity duration-700 ease-out"
            style={{ opacity: activeScreen === screen && !isContactOpen ? 1 : 0 }}
          />
        </picture>
      ))}
    </div>
  )
})
