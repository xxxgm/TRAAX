import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@/components/beta/beta.css';

export const metadata: Metadata = {
  title: 'TRAAX · Join the beta',
  description: 'Track every set, run and recovery day on your phone. Try TRAAX before it opens.',
};

export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1 };

export default function BetaLayout({ children }: { children: ReactNode }) {
  return children;
}
