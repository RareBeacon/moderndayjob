import { describe, expect, it, vi, beforeEach } from 'vitest';

/**
 * POST /api/auth/verify · pre-session email verification for password
 * signups. 'send' is anti-enumerative (identical ok for unknown/verified
 * accounts); 'confirm' activates the account and triggers the welcome email
 * exactly once; failures are generic; both actions rate-limited.
 */

const { listUsers, updateUserById, profileUpdate } = vi.hoisted(() => ({
  listUsers: vi.fn(), updateUserById: vi.fn(), profileUpdate: vi.fn(),
}));
const { issueEmailVerificationCode, confirmEmailVerificationCode } = vi.hoisted(() => ({
  issueEmailVerificationCode: vi.fn(),
  confirmEmailVerificationCode: vi.fn(),
}));
const { sendWelcomeEmailOnce } = vi.hoisted(() => ({ sendWelcomeEmailOnce: vi.fn() }));
const { enforceRateLimit } = vi.hoisted(() => ({ enforceRateLimit: vi.fn() }));

vi.mock('@/lib/supabase', () => ({
  supabaseAdmin: {
    auth: { admin: { listUsers, updateUserById } },
    from: (table: string) => {
      if (table !== 'profiles') throw new Error('Unexpected table');
      return { update: profileUpdate };
    },
  },
}));
vi.mock('@/lib/auth-oauth', () => ({ issueEmailVerificationCode, confirmEmailVerificationCode }));
vi.mock('@/lib/email/welcome', () => ({ sendWelcomeEmailOnce }));
vi.mock('@/lib/rate-limit', () => ({
  enforceRateLimit,
  requestIp: () => '127.0.0.1',
}));
vi.mock('@/lib/audit', () => ({ auditEvent: vi.fn() }));

import { POST } from '@/app/api/auth/verify/route';

function req(body: unknown) {
  return new Request('http://localhost/api/auth/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const UNCONFIRMED = { id: 'u1', email: 'ada@example.com', email_confirmed_at: null };
const CONFIRMED = { id: 'u2', email: 'verified@example.com', email_confirmed_at: '2026-09-17T00:00:00Z' };

beforeEach(() => {
  vi.clearAllMocks();
  enforceRateLimit.mockResolvedValue({ allowed: true });
  listUsers.mockResolvedValue({ data: { users: [UNCONFIRMED, CONFIRMED] }, error: null });
  updateUserById.mockResolvedValue({ data: {}, error: null });
  profileUpdate.mockReturnValue({ eq: async () => ({ error: null }) });
  issueEmailVerificationCode.mockResolvedValue({ sent: true, cooldown: false });
  confirmEmailVerificationCode.mockResolvedValue('VERIFIED');
  sendWelcomeEmailOnce.mockResolvedValue(undefined);
});

describe('POST /api/auth/verify (send)', () => {
  it('issues a signup code for an unconfirmed account', async () => {
    const res = await POST(req({ action: 'send', email: 'ada@example.com' }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ ok: true });
    expect(issueEmailVerificationCode).toHaveBeenCalledWith(
      { id: 'u1', email: 'ada@example.com', fullName: null },
      { kind: 'signup' },
    );
  });

  it('responds identically for unknown, verified, pending, cooldown, and delivery failure', async () => {
    const unknown = await POST(req({ action: 'send', email: 'ghost@example.com' }));
    const verified = await POST(req({ action: 'send', email: 'verified@example.com' }));
    const pending = await POST(req({ action: 'send', email: 'ada@example.com' }));
    issueEmailVerificationCode.mockResolvedValueOnce({ sent: false, cooldown: true });
    const cooldown = await POST(req({ action: 'send', email: 'ada@example.com' }));
    issueEmailVerificationCode.mockResolvedValueOnce({ sent: false, cooldown: false, error: 'REJECTED' });
    const failure = await POST(req({ action: 'send', email: 'ada@example.com' }));
    const responses = [unknown, verified, pending, cooldown, failure];
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    const bodies = await Promise.all(responses.map((r) => r.json()));
    for (const body of bodies) expect(body).toEqual(bodies[0]);
    expect(bodies[0]).toMatchObject({ ok: true, message: expect.stringMatching(/may be sent/i) });
  });

});

describe('POST /api/auth/verify (confirm)', () => {
  it('activates the account and sends the welcome email once', async () => {
    const res = await POST(req({ action: 'confirm', email: 'ada@example.com', code: '123456' }));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
    expect(confirmEmailVerificationCode).toHaveBeenCalledWith({ id: 'u1' }, '123456', { markProfileVerified: false });
    expect(updateUserById).toHaveBeenCalledWith('u1', { email_confirm: true });
    expect(profileUpdate).toHaveBeenCalledWith(expect.objectContaining({ email_verified_at: expect.any(String) }));
    expect(sendWelcomeEmailOnce).toHaveBeenCalledWith('u1', 'ada@example.com');
  });

  it('does not reveal an already-confirmed account', async () => {
    const res = await POST(req({ action: 'confirm', email: 'verified@example.com', code: '123456' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ ok: false, message: 'That code did not work. Check the code or request a new one.' });
    expect(confirmEmailVerificationCode).not.toHaveBeenCalled();
    expect(sendWelcomeEmailOnce).not.toHaveBeenCalled();
  });

  it('never marks the profile when Supabase authentication confirmation fails', async () => {
    updateUserById.mockResolvedValue({ data: null, error: { message: 'auth database down' } });
    const res = await POST(req({ action: 'confirm', email: 'ada@example.com', code: '123456' }));
    expect(res.status).toBe(500);
    expect(profileUpdate).not.toHaveBeenCalled();
    expect(JSON.stringify(await res.json())).not.toContain('auth database down');
  });

  it('does not claim complete verification if the profile write fails', async () => {
    profileUpdate.mockReturnValue({ eq: async () => ({ error: { message: 'profile database down' } }) });
    const res = await POST(req({ action: 'confirm', email: 'ada@example.com', code: '123456' }));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('profile database down');
    expect(sendWelcomeEmailOnce).not.toHaveBeenCalled();
  });

  it('rejects an expired code without confirming Supabase', async () => {
    confirmEmailVerificationCode.mockResolvedValue('EXPIRED');
    const res = await POST(req({ action: 'confirm', email: 'ada@example.com', code: '123456' }));
    expect(res.status).toBe(400);
    expect((await res.json()).message).toMatch(/did not work/i);
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('rejects an invalid code with a generic message', async () => {
    confirmEmailVerificationCode.mockResolvedValue('INVALID');
    const res = await POST(req({ action: 'confirm', email: 'ada@example.com', code: '000000' }));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({ ok: false });
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('rejects an unknown email generically (no enumeration)', async () => {
    const res = await POST(req({ action: 'confirm', email: 'ghost@example.com', code: '123456' }));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({ ok: false, message: /code did not work/i });
  });

  it('rate limits', async () => {
    enforceRateLimit.mockResolvedValue({ allowed: false });
    const res = await POST(req({ action: 'send', email: 'ada@example.com' }));
    expect(res.status).toBe(429);
  });
});
