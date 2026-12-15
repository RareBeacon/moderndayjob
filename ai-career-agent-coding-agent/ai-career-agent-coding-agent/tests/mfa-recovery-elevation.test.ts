import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ elevate: vi.fn(), consume: vi.fn(), cookieSet: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: 'session-token' }), set: mocks.cookieSet }) }));
vi.mock('@/lib/auth', () => ({ requireUser: vi.fn(async () => ({ id: 'user-1' })) }));
vi.mock('@/lib/rate-limit', () => ({ enforceRateLimit: vi.fn(async () => ({ allowed: true })), requestIp: () => 'test' }));
vi.mock('@/lib/security/mfa-recovery', () => ({ verifyAndConsumeRecoveryCode: mocks.consume, countUnusedRecoveryCodes: vi.fn(async () => 4) }));
vi.mock('@/lib/session', () => ({ APP_SESSION_COOKIE: 'jobiest_app_session', appSessionCookieOptions: () => ({}), createAppSession: vi.fn(), markAppSessionRecoveryVerified: mocks.elevate }));
vi.mock('@/lib/audit', () => ({ auditEvent: vi.fn(async () => {}) }));
vi.mock('@/lib/supabase', () => ({ supabaseAdmin: { from: () => ({ insert: vi.fn(async () => ({})) }) } }));
import { POST } from '@/app/api/auth/mfa/verify-recovery/route';
const request = () => new Request('https://jobiest.com/api/auth/mfa/verify-recovery', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: 'ABCD-EFGH-JKLM' }) });
describe('MFA recovery elevation', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.consume.mockResolvedValue(true); });
  it('does not claim success when session elevation fails', async () => {
    mocks.elevate.mockResolvedValue({ ok: false });
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: 'SESSION_ELEVATION_FAILED' });
  });
  it('reports success after elevation', async () => {
    mocks.elevate.mockResolvedValue({ ok: true });
    expect((await POST(request())).status).toBe(200);
  });
});
