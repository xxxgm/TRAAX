import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Providers } from '@/components/Providers';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/outfit';
import 'maplibre-gl/dist/maplibre-gl.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'TRAAX · Workout, Cardio & Sports Tracker',
  description: 'Track gym sets, cardio routes and sports matches, recovery, PRs, mutuals and Bali post-workout eats.',
  applicationName: 'TRAAX',
  icons: { icon: '/icon.svg', apple: { url: '/traax-touch-icon.png', sizes: '180x180' } },
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'TRAAX', statusBarStyle: 'black' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#070B0A',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
