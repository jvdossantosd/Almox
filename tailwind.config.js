/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        sige: {
          purple: '#5B21B6',
          'purple-hover': '#4C1D95',
          'purple-dark': '#3B1F6E',
          'purple-light': '#EDE9FE',
          'purple-border': '#DDD6FE',
          bg: '#F8F9FC',
          card: '#FFFFFF',
          text: '#1F2937',
          muted: '#6B7280',
          border: '#E2E8F0',
          // status colors
          ok: '#16A34A',
          out: '#EA580C',
          balance: '#2563EB',
          low: '#D97706',
          critical: '#DC2626',
          zero: '#991B1B',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Poppins', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        'sige-sm': '0.375rem',
        'sige': '0.5rem',
        'sige-lg': '0.75rem',
        'sige-xl': '1rem',
      },
      boxShadow: {
        'sige-sm': '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        'sige': '0 1px 3px 0 rgba(0, 0, 0, 0.08), 0 1px 2px -1px rgba(0, 0, 0, 0.08)',
        'sige-card': '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -2px rgba(0, 0, 0, 0.05)',
        'sige-modal': '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
      }
    },
  },
  plugins: [],
}
