'use client';

import { useEffect, useState } from 'react';
import { BRAND_GREEN, WM_T_GREEN, WM_T_WHITE } from './Logo';

/** How long the letters take to land, the splash never leaves earlier than this. */
const MIN_MS = 1700;

/**
 * Loading screen on a fresh open or reload: the TRAAX letters drop in one by one, the
 * green tab slides into the T, then the screen fades once the session is ready.
 */
export function BootSplash({ ready }: { ready: boolean }) {
  const [phase, setPhase] = useState<'show' | 'leave' | 'gone'>('show');
  const [minDone, setMinDone] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setMinDone(true), reduce ? 300 : MIN_MS);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (ready && minDone) setPhase((p) => (p === 'show' ? 'leave' : p));
  }, [ready, minDone]);
  useEffect(() => {
    if (phase !== 'leave') return;
    const t = window.setTimeout(() => setPhase('gone'), 520);
    return () => window.clearTimeout(t);
  }, [phase]);
  if (phase === 'gone') return null;
  const sw = 20;
  return (
    <div className={`traax-splash fixed inset-0 z-[200] grid place-items-center bg-[#050807] ${phase === 'leave' ? 'is-leaving' : ''}`} role="status" aria-label="Loading TRAAX">
      <style>{`
        .traax-splash { transition: opacity .5s cubic-bezier(.16,1,.3,1), transform .5s cubic-bezier(.16,1,.3,1); }
        .traax-splash.is-leaving { opacity: 0; transform: scale(1.04); pointer-events: none; }
        .traax-splash .glow { position:absolute; inset:0; background: radial-gradient(40% 30% at 50% 50%, rgba(163,230,53,.16), transparent 70%); animation: ts-glow 2.4s ease-in-out infinite; }
        .traax-splash .lt { opacity: 0; transform: translateY(60px); animation: ts-drop .7s cubic-bezier(.2,1.3,.4,1) forwards; transform-box: fill-box; }
        .traax-splash .draw { stroke-dasharray: 1; stroke-dashoffset: 1; animation: ts-draw .55s cubic-bezier(.65,0,.35,1) forwards; }
        .traax-splash .tab { opacity: 0; transform: translateX(80px); animation: ts-tab .55s cubic-bezier(.16,1,.3,1) 1.05s forwards; }
        .traax-splash .bar { transform-origin: left; transform: scaleX(0); animation: ts-bar 1.4s cubic-bezier(.65,0,.35,1) .2s forwards; }
        .traax-splash .tag { opacity: 0; animation: ts-fade .6s ease 1.2s forwards; }
        @keyframes ts-drop { to { opacity: 1; transform: none; } }
        @keyframes ts-draw { to { stroke-dashoffset: 0; } }
        @keyframes ts-tab { to { opacity: 1; transform: none; } }
        @keyframes ts-bar { to { transform: scaleX(1); } }
        @keyframes ts-fade { to { opacity: 1; } }
        @keyframes ts-glow { 50% { opacity: .55; } }
        @media (prefers-reduced-motion: reduce) { .traax-splash .lt, .traax-splash .tab, .traax-splash .tag { animation: none; opacity: 1; transform: none; } .traax-splash .draw { animation: none; stroke-dashoffset: 0; } .traax-splash .bar { animation: none; transform: none; } }
      `}</style>
      <div className="glow" aria-hidden />
      <div className="relative flex flex-col items-center">
        <svg viewBox="-10 -20 973 222" className="w-[min(68vw,340px)] overflow-visible" aria-hidden>
          <clipPath id="ts-clip">
            <rect x="-12" y="0" width="980" height="182" />
          </clipPath>
          <g clipPath="url(#ts-clip)">
            <g className="lt" style={{ animationDelay: '0.05s' }}>
              <polygon points={WM_T_WHITE} fill="#fff" />
            </g>
            <polygon className="tab" points={WM_T_GREEN} fill={BRAND_GREEN} />
            <g className="lt" style={{ animationDelay: '0.2s' }} fill="none" stroke="#fff" strokeWidth={sw}>
              <path className="draw" pathLength={1} style={{ animationDelay: '0.2s' }} d="M210,192 V10 H278 a41.5,41.5 0 0 1 0,83 H210" />
              <path className="draw" pathLength={1} style={{ animationDelay: '0.45s' }} d="M278,93 L340,192" />
            </g>
            <g className="lt" style={{ animationDelay: '0.35s' }} fill="none" stroke="#fff" strokeWidth={sw}>
              <path className="draw" pathLength={1} style={{ animationDelay: '0.35s' }} d="M391,196 L470.5,-14 L550,196" strokeMiterlimit={12} />
            </g>
            <g className="lt" style={{ animationDelay: '0.5s' }} fill="none" stroke="#fff" strokeWidth={sw}>
              <path className="draw" pathLength={1} style={{ animationDelay: '0.5s' }} d="M593,196 L672.5,-14 L752,196" strokeMiterlimit={12} />
            </g>
            <g className="lt" style={{ animationDelay: '0.65s' }} fill="none" stroke="#fff" strokeWidth={sw}>
              <path className="draw" pathLength={1} style={{ animationDelay: '0.65s' }} d="M792,-8 L947,190" />
              <path className="draw" pathLength={1} style={{ animationDelay: '0.8s' }} d="M947,-8 L792,190" />
            </g>
          </g>
        </svg>
        <div className="mt-7 h-[3px] w-[min(40vw,170px)] overflow-hidden rounded-full bg-white/10">
          <div className="bar h-full w-full rounded-full" style={{ background: BRAND_GREEN }} />
        </div>
        <div className="tag mt-4 text-[12px] font-medium tracking-[0.28em] text-white/55" translate="no">
          TRACK EVERY MOVE
        </div>
      </div>
    </div>
  );
}
