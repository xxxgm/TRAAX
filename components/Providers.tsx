'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { LangProvider } from '@/lib/i18n';
import { StoreProvider } from '@/lib/store';
import { AppBackdrop } from './AppBackdrop';
import { BootSplash } from './BootSplash';
import { CardSpotlight } from './motion';
import { Onboarding } from './Onboarding';
import { Shell } from './Shell';
import { ToastProvider } from './ui';

export function Providers({ children }: { children: ReactNode }) {
  // the white beta pages stand on their own, without the app around them
  if (usePathname()?.startsWith('/beta')) return <>{children}</>;
  return (
    <LangProvider>
      <ToastProvider>
        <AppBackdrop />
        <CardSpotlight />
        <StoreProvider fallback={(boot) => <Onboarding boot={boot} />} splash={(done) => <BootSplash ready={done} />}>
          <Shell>{children}</Shell>
        </StoreProvider>
      </ToastProvider>
    </LangProvider>
  );
}
