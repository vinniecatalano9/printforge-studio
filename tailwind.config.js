/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: {
          DEFAULT: '#0f1019',
          50: '#161825',
          100: '#1e2035',
          200: '#272940',
          300: '#2d3050',
          400: '#363960',
        },
        accent: {
          DEFAULT: '#14b8a6',
          hover: '#0d9488',
          muted: '#134e4a',
        },
        txt: {
          DEFAULT: '#e8e9f0',
          secondary: '#8b8ea3',
          muted: '#5c5f78',
        },
      },
      fontFamily: {
        heading: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        body: ['"DM Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
};
