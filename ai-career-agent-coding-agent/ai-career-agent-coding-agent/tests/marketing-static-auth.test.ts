import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true }), requestIp: vi.fn().mockReturnValue('test') }));
vi.mock('@/lib/auth', () => ({ getOptionalUser: vi.fn() }));
import { getOptionalUser } from '@/lib/auth';
import { GET } from '@/app/api/auth/marketing-status/route';

describe('cache-safe marketing authentication', () => {
  it.each([false, true])('returns only a private, uncacheable auth status: %s', async (signedIn) => {
    vi.mocked(getOptionalUser).mockResolvedValueOnce(signedIn ? { id: 'test' } as never : null);
    const response = await GET({} as never);
    expect(await response.json()).toEqual({ authenticated: signedIn });
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(response.headers.get('vary')).toContain('Cookie');
  });
  it.each(['about', 'pricing', 'how-it-works', 'help', 'help/getting-started', 'support', 'tools', 'templates/[slug]'])('%s leaves auth out of shared markup', (route) => {
    const source = readFileSync(`app/${route}/page.tsx`, 'utf8');
    expect(source).not.toContain('getOptionalUser');
    expect(source).toContain('autoAuth');
  });
});
