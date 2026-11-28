/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        sand: {
          50: '#FBF8F3',
          100: '#F5EFE6',
          200: '#EBE0D0',
          300: '#DCCBB2',
          400: '#C4AE8E',
          500: '#9B8468',
        },
        wine: {
          50: '#FBF0F2',
          100: '#F5DCE1',
          200: '#E5B2BE',
          300: '#D17A8D',
          400: '#B5425A',
          500: '#94253B',
          600: '#7A1C2E',
          700: '#5E1423',
          800: '#420D18',
          900: '#2A0810',
        },
        obsidian: {
          50: '#F5EFE6',
          100: '#EAE0D0',
          200: '#D6C8B4',
          300: '#B5A48F',
          400: '#8A7B6A',
          500: '#61554A',
          600: '#3E3631',
          700: '#282220',
          800: '#1A1515',
          900: '#110E0E',
          950: '#090708',
        },
        // Remap neutral slate to warm Light Sand -> True Obsidian Black so no cool blue-grey leaks in
        slate: {
          50: '#FBF8F3',
          100: '#F5EFE6',
          200: '#E4D8C6',
          300: '#CEBEA8',
          400: '#9B8C7B',
          500: '#6E6156',
          600: '#4A403A',
          700: '#2E2726',
          800: '#1D1819',
          900: '#120E0F',
          950: '#090708',
        },
        brand: {
          wine: '#7A1C2E',
          wineBright: '#94253B',
          wineDeep: '#5E1423',
          sand: '#F5EFE6',
          sandLight: '#FBF8F3',
          black: '#0E0B0C',
        },
      },
      boxShadow: {
        glow: '0 10px 36px -10px rgba(122, 28, 46, 0.32)',
        'glow-lg': '0 18px 50px -12px rgba(122, 28, 46, 0.42)',
        soft: '0 8px 30px rgba(14, 11, 12, 0.08)',
        'soft-dark': '0 12px 34px rgba(0, 0, 0, 0.48)',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        slideInLeft: {
          '0%': { opacity: '0', transform: 'translateX(-18px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-7px)' },
        },
        pulseWine: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(122, 28, 46, 0.35)' },
          '50%': { boxShadow: '0 0 0 8px rgba(122, 28, 46, 0)' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fadeIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        'scale-in': 'scaleIn 0.35s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-in-left': 'slideInLeft 0.32s cubic-bezier(0.22, 1, 0.36, 1) both',
        'float-slow': 'floatSlow 6s ease-in-out infinite',
        'pulse-wine': 'pulseWine 2.4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};
