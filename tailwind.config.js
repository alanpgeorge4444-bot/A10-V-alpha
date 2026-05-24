/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Dark aesthetic theme colors
        pitch: {
          light: '#10b981', // emerald-500
          DEFAULT: '#047857', // emerald-700
          dark: '#064e3b', // emerald-900
          grass: '#022c22', // emerald-950
        },
        rarity: {
          white: '#f8fafc',  // slate-50
          bronze: '#d97706', // amber-600
          silver: '#94a3b8', // slate-400
          gold: '#eab308',   // yellow-500
          black: '#1e293b',  // slate-800
          legend: '#f59e0b', // amber-500 with customized animations
        }
      },
      fontFamily: {
        sans: ['Inter', 'Outfit', 'sans-serif'],
      },
      boxShadow: {
        'glass-sm': '0 2px 8px 0 rgba(0, 0, 0, 0.3)',
        'glass-md': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
        'rarity-legend': '0 0 15px rgba(245, 158, 11, 0.4)',
        'rarity-gold': '0 0 12px rgba(234, 179, 8, 0.3)',
      },
      backgroundImage: {
        'radial-pitch': 'radial-gradient(circle at center, #064e3b 0%, #022c22 100%)',
        'glass-gradient': 'linear-gradient(135deg, rgba(30, 41, 59, 0.5) 0%, rgba(15, 23, 42, 0.8) 100%)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow-legend': 'glow-legend-pulse 2.5s ease-in-out infinite alternate',
      },
      keyframes: {
        'glow-legend-pulse': {
          '0%': { boxShadow: '0 0 10px rgba(245, 158, 11, 0.3), inset 0 0 5px rgba(245, 158, 11, 0.1)' },
          '100%': { boxShadow: '0 0 25px rgba(245, 158, 11, 0.6), inset 0 0 15px rgba(245, 158, 11, 0.3)' }
        }
      }
    },
  },
  plugins: [],
}
