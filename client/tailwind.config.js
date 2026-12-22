/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class', // default to dark via a `dark` class on <html>, toggle adds/removes it
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: { DEFAULT: '#0D110F', light: '#F6F7F5' },
        surface: {
          DEFAULT: '#141A17',
          raised: '#1B2320',
          light: '#FFFFFF',
        },
        border: {
          hairline: '#26302C',
          DEFAULT: '#324039',
          'hairline-light': '#E6E9E5',
          light: '#D2D8D1',
        },
        ink: {
          primary: '#EDEFEC',
          secondary: '#9FAFA6',
          tertiary: '#7E8E85',
          'primary-light': '#111613',
          'secondary-light': '#4C5951',
          'tertiary-light': '#647269',
        },
        brand: {
          400: '#2F9474',
          500: '#1F7A5C',
          700: '#15573F',
          'light-500': '#176B4F',
        },
        seal: { DEFAULT: '#C9A05B', light: '#9C7A3D' },
        status: {
          shipped: { DEFAULT: '#4C8DD9', light: '#2E6BB0' },
          delivered: { DEFAULT: '#2F9C93', light: '#1F7A72' },
          hold: { DEFAULT: '#8C2F39', light: '#7A2A32' },
          neutral: { DEFAULT: '#5B6B64', light: '#55645C' },
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
        mono: ['"Plus Jakarta Sans"', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        none: '0px',
        sm: '4px',
        DEFAULT: '8px',
        md: '8px',
        lg: '12px',
      },
      boxShadow: {
        overlay: '0 8px 24px rgba(0,0,0,.35)',
        'overlay-light': '0 8px 24px rgba(16,20,15,.12)',
        none: 'none',
      },
    },
  },
  plugins: [],
};
