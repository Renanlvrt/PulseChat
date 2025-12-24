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
        // Primary brand color - Trust-inducing blue (from research)
        primary: {
          50: '#e3f2fd',
          100: '#bbdefb',
          200: '#90caf9',
          300: '#64b5f6',
          400: '#42a5f5',
          500: '#0088cc', // Main brand color (Telegram-inspired)
          600: '#0077b3',
          700: '#006699',
          800: '#005580',
          900: '#004466',
        },
        // Success green (WhatsApp-inspired)
        success: {
          500: '#25D366',
          600: '#1da851',
        },
        // Dark mode surfaces (from research - not pure black)
        dark: {
          bg: '#121212',
          surface1: '#1E1E1E',
          surface2: '#2A2A2A',
          surface3: '#333333',
          surface4: '#3F3F3F',
        },
        // Chat bubble colors
        bubble: {
          sent: '#0088cc',
          received: '#E5E5EA',
          receivedDark: '#2A2A2A',
        }
      },
      spacing: {
        // 8-point grid system (from research)
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
      borderRadius: {
        // Chat bubble radius (16-18pt from research)
        'bubble': '1.125rem',
      },
      fontSize: {
        // Typography scale
        'xxs': ['0.6875rem', { lineHeight: '1rem' }], // 11px
        'caption': ['0.75rem', { lineHeight: '1rem' }], // 12px
      },
      animation: {
        // Message animations (200-300ms, ease-out from research)
        'message-in': 'messageIn 0.25s ease-out',
        'fade-in': 'fadeIn 0.2s ease-out',
        'typing-dot': 'typingDot 0.6s infinite',
        'pulse-soft': 'pulseSoft 2s infinite',
      },
      keyframes: {
        messageIn: {
          '0%': { opacity: '0', transform: 'translateY(-10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        typingDot: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
      },
      boxShadow: {
        // Elevation system (from research)
        'elevation-1': '0px 1px 3px rgba(0,0,0,0.12), 0px 1px 2px rgba(0,0,0,0.24)',
        'elevation-2': '0px 3px 6px rgba(0,0,0,0.15), 0px 2px 4px rgba(0,0,0,0.12)',
        'elevation-3': '0px 10px 20px rgba(0,0,0,0.19), 0px 3px 6px rgba(0,0,0,0.23)',
      },
    },
  },
  plugins: [],
}
