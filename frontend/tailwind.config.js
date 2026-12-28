/**
 * Black on white with one orange; green and red are reserved for price movement.
 * The default Tailwind names are remapped so every screen follows one system
 * (`blue` is the accent).
 *
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        zinc: {
          50: '#f7f7f7', 100: '#f0f0f0', 200: '#e6e6e6', 300: '#d2d2d2', 400: '#949494',
          500: '#666666', 600: '#484848', 700: '#333333', 800: '#242424', 900: '#181818', 950: '#0e0e0e',
        },
        blue: {
          50: '#fff2ec', 100: '#ffe1d4', 200: '#ffc3aa', 300: '#ff9d73', 400: '#ff7a42',
          500: '#ff5a1f', 600: '#d9480f', 700: '#b93a08', 800: '#932f0a', 900: '#77290d', 950: '#3f1204',
        },
        emerald: {
          50: '#e9f8f1', 100: '#cdefdf', 300: '#6fd1a6', 400: '#3cbd89', 500: '#0c9d61',
          600: '#0b8257', 700: '#096947', 900: '#0a3d2c', 950: '#062519',
        },
        rose: {
          50: '#fdeef0', 100: '#fad9de', 300: '#ef8f9c', 400: '#e76577', 500: '#e5374b',
          600: '#bb2a45', 700: '#9b2038', 900: '#561623', 950: '#340b13',
        },
      },
      fontFamily: {
        sans: ['"Schibsted Grotesk"', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Slightly larger small sizes than Tailwind's, for reading on a phone.
        xs: ['0.8125rem', { lineHeight: '1.15rem' }],
      },
    },
  },
  plugins: [],
}
