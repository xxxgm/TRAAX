'use client';

import type { ReactNode } from 'react';
import { StoreProvider } from '@/lib/store';
import { Onboarding } from './Onboarding';
import { Shell } from './Shell';
import { ToastProvider } from './ui';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <StoreProvider fallback={(boot) => <Onboarding boot={boot} />}>
        <Shell>{children}</Shell>
      </StoreProvider>
    </ToastProvider>
  );
}
