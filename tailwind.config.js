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
          'purple-dark': '#3B1F6E',
          'purple-light': '#EDE9FE',
          'purple-border': '#DDD6FE',
          bg: '#F5F5FA',
          card: '#FFFFFF',
          text: '#1F2937',
          muted: '#6B7280',
          border: '#E5E7EB',
          // status colors
          ok: '#22C55E',
          out: '#F97316',
          balance: '#3B82F6',
          low: '#F59E0B',
          critical: '#EF4444',
          zero: '#991B1B',
        }
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        display: ['Poppins', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        'sige': '0 1px 3px 0 rgba(0, 0, 0, 0.06), 0 1px 2px 0 rgba(0, 0, 0, 0.04)',
        'sige-card': '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
      }
    },
  },
  plugins: [],
}
