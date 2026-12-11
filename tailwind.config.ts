import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0A0A0B',
        surface: '#161618',
        line: '#26262A',
        raised: '#1E1E22',
        lime: { DEFAULT: '#A3E635', soft: 'rgba(163,230,53,0.12)' },
        cyan: { DEFAULT: '#38BDF8', soft: 'rgba(56,189,248,0.12)' },
        alert: '#EF4444',
        amber: '#F59E0B',
        paper: '#F8FAFC',
        muted: '#8A8A93',
        dim: '#5C5C64',
      },
      fontFamily: {
        sans: ["'SF Pro Display'", '-apple-system', 'BlinkMacSystemFont', "'Inter'", "'Segoe UI'", 'sans-serif'],
      },
      borderRadius: { xl2: '1.25rem' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'scale-in': { '0%': { opacity: '0', transform: 'scale(.96)' }, '100%': { opacity: '1', transform: 'scale(1)' } },
        'sheet-up': { '0%': { transform: 'translateY(24px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        pulse2: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.45' } },
      },
      animation: {
        'fade-up': 'fade-up .32s cubic-bezier(.2,.8,.2,1) backwards',
        'scale-in': 'scale-in .22s cubic-bezier(.2,.8,.2,1) both',
        'sheet-up': 'sheet-up .28s cubic-bezier(.2,.8,.2,1) both',
        pulse2: 'pulse2 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
export default config;
