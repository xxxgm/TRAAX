import { handle } from '@/server/routes';

// Every /api/* request runs on the server as a Vercel Function.
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const run = (req: Request) => handle(req);
export { run as DELETE, run as GET, run as PATCH, run as POST, run as PUT };
