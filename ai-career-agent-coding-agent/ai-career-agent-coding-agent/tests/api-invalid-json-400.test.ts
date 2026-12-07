import { describe, expect, it } from 'vitest';

/**
 * Regression guard (2026-12-07): POSTing malformed JSON to /api/support/chat
 * and /api/support/tickets returned HTTP 500 because the SyntaxError from
 * request.json() fell into the route's generic catch. Malformed input is a
 * client error and must be 400.
 */

function post(body: string, url: string): Request {
  return new Request(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  });
}

describe('malformed JSON bodies are rejected with 400, not 500', () => {
  it('/api/support/tickets', async () => {
    const { POST } = await import('@/app/api/support/tickets/route');
    const res = await POST(post('{"__probe":', 'http://localhost/api/support/tickets'));
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toBe('INVALID_JSON');
  });

  it('/api/support/chat', async () => {
    const { POST } = await import('@/app/api/support/chat/route');
    const res = await POST(post('{"__probe":', 'http://localhost/api/support/chat'));
    expect(res.status).toBe(400);
    const json = (await res.json()) as { error?: string };
    expect(json.error).toBe('INVALID_JSON');
  });
});
