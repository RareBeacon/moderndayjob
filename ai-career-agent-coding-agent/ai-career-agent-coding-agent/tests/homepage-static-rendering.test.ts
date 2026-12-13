import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Regression guard (performance fix 2026-12-13).
 *
 * The homepage used to `await searchParams`, which made Next.js render it
 * dynamically on every request. Vercel therefore could never cache it:
 *   cache-control: private, no-cache, no-store
 *   x-vercel-cache: MISS
 * Every visitor and crawler hit paid full server render cost, and the page
 * could not be served from the CDN edge.
 *
 * The OAuth return handling that used searchParams is already client-side in
 * HomeClient, so the server component does not need request data at all.
 */
describe('homepage rendering contract', () => {
  const source = readFileSync('app/page.tsx', 'utf-8');

  it('opts into static rendering', () => {
    expect(source).toMatch(/export\s+const\s+dynamic\s*=\s*['"]force-static['"]/);
  });

  it('does not await request data (which would force dynamic rendering)', () => {
    expect(source).not.toMatch(/await\s+searchParams/);
    expect(source).not.toMatch(/searchParams\s*:\s*Promise/);
    expect(source).not.toMatch(/\bcookies\(\)/);
    expect(source).not.toMatch(/\bheaders\(\)/);
  });

  it('still ships the structured data and the client homepage', () => {
    expect(source).toContain('websiteJsonLd');
    expect(source).toContain('organizationJsonLd');
    expect(source).toContain('HomeClient');
  });

  it('HomeClient keeps the client-side OAuth return redirect', () => {
    const client = readFileSync('app/HomeClient.tsx', 'utf-8');
    expect(client).toContain('/auth/callback');
    expect(client).toContain('window.location.search');
  });
});
