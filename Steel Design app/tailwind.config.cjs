/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Map to CSS variables so Tailwind classes respond to theme changes
        surface:  'var(--color-surface)',
        surface2: 'var(--color-surface-2)',
        surface3: 'var(--color-surface-3)',
        surface4: 'var(--color-surface-4)',
        border:   'var(--color-border)',
        text:     'var(--color-text)',
        muted:    'var(--color-text-muted)',
        accent:   'var(--color-accent)',

        // Static brand / status colours
        primary: '#0d1117',
        success: '#4ade80',
        warning: '#fbbf24',
        danger:  '#f87171',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
      },
      keyframes: {
        fadeIn: {
          '0%':   { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
