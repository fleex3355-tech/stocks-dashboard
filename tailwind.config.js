/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}'
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Noto Sans TC"',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"PingFang TC"',
          '"Microsoft JhengHei"',
          'sans-serif'
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace'
        ]
      },
      colors: {
        surface: {
          950: '#07090f',
          900: '#0d111a',
          850: '#121826',
          800: '#182032',
          700: '#232f47'
        }
      }
    }
  },
  plugins: []
}
