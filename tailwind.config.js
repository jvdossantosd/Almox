/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        almox: {
          papel: 'var(--almox-papel)',
          'papel-2': 'var(--almox-papel-2)',
          'papel-3': 'var(--almox-papel-3)',
          tinta: 'var(--almox-tinta)',
          aco: 'var(--almox-aco)',
          linha: 'var(--almox-linha)',
          sinal: 'var(--almox-sinal)',
          ok: 'var(--almox-status-ok)',
          baixo: 'var(--almox-status-baixo)',
          critico: 'var(--almox-status-critico)',
          entrada: 'var(--almox-entrada)',
          saida: 'var(--almox-saida)',
        },
      },
      fontFamily: {
        sans: ["'IBM Plex Sans'", "system-ui", "-apple-system", "sans-serif"],
        condensed: ["'IBM Plex Sans Condensed'", "'IBM Plex Sans'", "sans-serif"],
        mono: ["'IBM Plex Mono'", "monospace"],
      },
      borderRadius: {
        'almox-sm': '2px',
        'almox': '4px',
        'almox-lg': '6px',
      },
      boxShadow: {
        'hard': '3px 3px 0 var(--almox-tinta)',
        'hard-sm': '2px 2px 0 var(--almox-tinta)',
        'hard-lg': '5px 5px 0 var(--almox-tinta)',
        'hard-sinal': '3px 3px 0 var(--almox-sinal)',
      },
      borderWidth: {
        '1': '1px',
        '2': '2px',
        '3': '3px',
      }
    },
  },
  plugins: [],
}
