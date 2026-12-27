'use client';

import { useEffect, useState } from 'react';
import { BetaAnswers, type BetaApi, type BetaData } from '@/components/beta/BetaAnswers';
import { api } from '@/lib/api';

const server: BetaApi = {
  load: () => api<BetaData>('GET', '/api/beta/answers'),
  accept: (id) => api('POST', `/api/beta/answers/${id}/accept`),
  decline: (id) => api('POST', `/api/beta/answers/${id}/decline`),
  send: (id, again) => api('POST', `/api/beta/answers/${id}/send`, { again }),
  reset: (id) => api('POST', `/api/beta/answers/${id}/reset`),
  remove: (id) => api('DELETE', `/api/beta/answers/${id}`),
  addLink: (label) => api('POST', '/api/beta/links', { label }),
  removeLink: (code) => api('DELETE', `/api/beta/links/${code}`),
  setOpen: (open) => api('PUT', '/api/beta/signup', { open }),
};

export default function Page() {
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(window.location.origin), []);
  return origin ? <BetaAnswers api={server} origin={origin} /> : null;
}
