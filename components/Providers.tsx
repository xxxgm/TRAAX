'use client';

import type { ReactNode } from 'react';
import { LangProvider } from '@/lib/i18n';
import { StoreProvider } from '@/lib/store';
import { AppBackdrop } from './AppBackdrop';
import { CardSpotlight } from './motion';
import { Onboarding } from './Onboarding';
import { Shell } from './Shell';
import { ToastProvider } from './ui';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <LangProvider>
      <ToastProvider>
        <AppBackdrop />
        <CardSpotlight />
        <StoreProvider fallback={(boot) => <Onboarding boot={boot} />}>
          <Shell>{children}</Shell>
        </StoreProvider>
      </ToastProvider>
    </LangProvider>
  );
}
