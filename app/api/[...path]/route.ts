import { handle } from '@/server/routes';

// Every /api/* request runs on the server as a Vercel Function.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// the rest timer push waits inside the function until the rest ends, up to four minutes per run
export const maxDuration = 300;

const run = (req: Request) => handle(req);
export { run as DELETE, run as GET, run as PATCH, run as POST, run as PUT };
