/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        sky: {
          100: '#e0f2ff',
          300: '#93d8ff',
          500: '#3f9cf6',
          700: '#2d67c9',
        },
        meadow: {
          200: '#c0f0a0',
          400: '#72c95e',
          700: '#2f7f2c',
        },
        sling: {
          300: '#d4a276',
          500: '#9c6644',
          700: '#6e3b1f',
        },
      },
    },
  },
  plugins: [],
}
