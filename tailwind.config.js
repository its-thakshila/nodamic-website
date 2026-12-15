/** @type {import('tailwindcss').Config} */
export default {
  future: {
    hoverOnlyWhenSupported: true,
  },
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      screens: {
        // New xs band for large phones / phablets (480px).
        // Keeps Tailwind defaults (sm:640, md:768, lg:1024, xl:1280, 2xl:1536) intact.
        // Mirrors BREAKPOINTS.xs in hero.config.js — keep in sync.
        'xs': '480px',
        // Portrait tablets (≥640px wide, taller than wide): a scaled-up version of the phone
        // composition. Mirrors isTabletPortrait in Node1Model.jsx — keep in sync.
        'tp': { raw: '(min-width: 640px) and (max-aspect-ratio: 1/1)' },
        // Desktop composition: ≥1024px wide AND landscape. Portrait tablets that are
        // 1024px+ wide (iPad Pro) get the tablet layout instead of a squeezed desktop one.
        // Mirrors isDesktopLayout() in Node1Model.jsx — keep in sync.
        'dt': { raw: '(min-width: 1024px) and (min-aspect-ratio: 1/1)' },
        // Wide desktop: screen 3 puts its feature list in a right-hand column. Used from 1300px wide,
        // or on any desktop at least 17:10 wide (1024×600, 1280×720) where there's room beside the model.
        // Mirrors the `narrow` check in Node1Model.jsx. Must stay after `dt` so its rules win.
        'dtw': { raw: '(min-width: 1300px) and (min-aspect-ratio: 1/1), (min-width: 1024px) and (min-aspect-ratio: 17/10)' },
      },
      fontFamily: {
        grotesk: ['"Space Grotesk"', 'sans-serif'],
        inter: ['"Inter"', 'sans-serif'],
      },
      colors: {
        bg: '#0a0a0a',
        surface: '#141414',
        border: '#2a2a2a',
        accent: '#ffffff',
        muted: '#6b6b6b',
      },
      letterSpacing: {
        widest2: '0.2em',
        widest3: '0.3em',
      }
    },
  },
  plugins: [
    // Hide scrollbars while preserving scroll behaviour (used by StoriesScreen card row)
    function ({ addUtilities }) {
      addUtilities({
        '.scrollbar-hide': {
          '-ms-overflow-style': 'none',
          'scrollbar-width': 'none',
          '&::-webkit-scrollbar': { display: 'none' },
        },
        '.line-clamp-3': {
          display: '-webkit-box',
          '-webkit-line-clamp': '3',
          '-webkit-box-orient': 'vertical',
          overflow: 'hidden',
        },
      })
    },
  ],
}
