import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#070B0A',
        surface: '#0E1413',
        line: '#1D2826',
        raised: '#141C1A',
        lime: { DEFAULT: '#A3E635', soft: 'rgba(163,230,53,0.12)' },
        cyan: { DEFAULT: '#5ED6B4', soft: 'rgba(94,214,180,0.12)' },
        teal: { DEFAULT: '#0F3F3F', 600: '#134A47', 400: '#2F7566' },
        celadon: '#B6D298',
        beige: '#DCE2C8',
        alert: '#EF4444',
        amber: '#F59E0B',
        paper: '#F8FAFC',
        muted: 'rgb(255 255 255 / 0.51)',
        dim: '#5A6661',
      },
      fontFamily: {
        // the Apple system font (SF Pro) on iPhone, iPad and Mac, Inter is the closest one elsewhere
        sans: ['-apple-system', 'BlinkMacSystemFont', "'Inter Variable'", "'Segoe UI'", 'sans-serif'],
        display: ['-apple-system', 'BlinkMacSystemFont', "'Inter Variable'", "'Segoe UI'", 'sans-serif'],
      },
      borderRadius: { xl2: '1.25rem' },
      keyframes: {
        'fade-in': { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        'scale-in': { '0%': { opacity: '0', transform: 'scale(.96)' }, '100%': { opacity: '1', transform: 'scale(1)' } },
        'confirm-in': { '0%': { opacity: '0', transform: 'translateY(14px) scale(.94)' }, '60%': { opacity: '1', transform: 'translateY(-2px) scale(1.01)' }, '100%': { opacity: '1', transform: 'translateY(0) scale(1)' } },
        'post-out': { '0%': { opacity: '1', transform: 'scale(1)' }, '100%': { opacity: '0', transform: 'scale(.94) translateY(-10px)', filter: 'blur(4px)' } },
        'sheet-up': { '0%': { transform: 'translateY(24px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
        pulse2: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.45' } },
        'page-in': { '0%': { opacity: '0', transform: 'translateY(14px)', filter: 'blur(6px)' }, '100%': { opacity: '1', transform: 'none', filter: 'blur(0)' } },
        marquee: { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(-50%)' } },
        'draw-line': { '0%': { strokeDashoffset: '1' }, '60%,100%': { strokeDashoffset: '0' } },
        float: { '0%,100%': { transform: 'translate3d(0,0,0)' }, '50%': { transform: 'translate3d(0,-10px,0)' } },
        'spin-slow': { to: { transform: 'rotate(360deg)' } },
        ping2: { '0%': { transform: 'scale(1)', opacity: '.7' }, '100%': { transform: 'scale(2.4)', opacity: '0' } },
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
      },
      animation: {
        'fade-in': 'fade-in .2s ease-out both',
        'fade-up': 'fade-up .32s cubic-bezier(.2,.8,.2,1) backwards',
        'scale-in': 'scale-in .22s cubic-bezier(.2,.8,.2,1) both',
        'confirm-in': 'confirm-in .32s cubic-bezier(.2,.8,.2,1) both',
        'post-out': 'post-out .32s cubic-bezier(.4,0,.2,1) forwards',
        'sheet-up': 'sheet-up .28s cubic-bezier(.2,.8,.2,1) both',
        pulse2: 'pulse2 1.6s ease-in-out infinite',
        'page-in': 'page-in .55s cubic-bezier(.16,1,.3,1) backwards',
        marquee: 'marquee 28s linear infinite',
        float: 'float 6s ease-in-out infinite',
        'spin-slow': 'spin-slow 18s linear infinite',
        ping2: 'ping2 1.8s cubic-bezier(.16,1,.3,1) infinite',
        shimmer: 'shimmer 2.4s linear infinite',
      },
    },
  },
  plugins: [],
};
export default config;
