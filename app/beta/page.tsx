'use client';

import { BetaPage } from '@/components/beta/BetaPage';
import type { BetaAnswer } from '@/components/beta/BetaForm';
import { api } from '@/lib/api';

const send = async (a: BetaAnswer, website: string) => {
  await api('POST', '/api/beta/apply', { ...a, website });
};

export default function Page() {
  return <BetaPage onSend={send} />;
}
