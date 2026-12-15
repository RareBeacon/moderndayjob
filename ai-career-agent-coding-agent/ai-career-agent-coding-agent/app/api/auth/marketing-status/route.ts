import { NextResponse, type NextRequest } from 'next/server';
import { enforceRateLimit, requestIp } from '@/lib/rate-limit';
import { getOptionalUser } from '@/lib/auth';

// This response is personalized and must never be stored in a shared cache.
export async function GET(req: NextRequest) {
  const rl = await enforceRateLimit(`auth:marketing-status:${requestIp(req)}`, 120, '1 m');
  if (!rl.allowed) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429, headers: { 'Cache-Control': 'private, no-store' } });
  const user = await getOptionalUser();
  return NextResponse.json(
    { authenticated: Boolean(user) },
    { headers: { 'Cache-Control': 'private, no-store, max-age=0', 'Vary': 'Cookie' } },
  );
}
