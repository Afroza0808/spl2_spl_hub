// Design tokens from Blueprint section G (G.2 palette, G.3 typography).
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 100: '#DCE4F0', 800: '#1E3A5F' },
        teal: { 700: '#0F766E' },
        amber: { 600: '#B45309' },
        brand: {
          info: '#1D4ED8',
          danger: '#B91C1C',
          confidential: '#6B21A8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Segoe UI', 'Arial', 'sans-serif'],
      },
      spacing: { sidebar: '15rem' },
    },
  },
  plugins: [],
};
