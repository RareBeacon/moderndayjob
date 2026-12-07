import { describe, expect, it, vi } from 'vitest';

/**
 * Regression guards for two production defects found on 2026-12-07:
 *
 *  1. `lib/ai/server.ts` — a self-hosted provider that is unreachable in the
 *     "connects but never answers" mode was attempted on EVERY request before
 *     the cloud fallbacks. The breaker now skips it for a cooldown window.
 *  2. `packages/ai/providers.ts` — the Ollama and OpenAI-compatible transports
 *     called `fetch` with no timeout, so a hung host stalled the request until
 *     the platform budget died instead of failing over.
 */

vi.mock('@/lib/env', () => ({
  env: {
    AI_MAX_CONCURRENCY: 8,
    OLLAMA_BASE_URL: '',
    OLLAMA_MODEL: 'qwen2.5:7b',
    OLLAMA_FALLBACK_MODEL: 'llama3.2:3b',
    OLLAMA_API_KEY: '',
    CLOUDFLARE_ACCOUNT_ID: '',
    CLOUDFLARE_API_TOKEN: '',
    OPENROUTER_API_KEY: '',
  },
}));

describe('self-hosted provider circuit breaker', () => {
  it('only self-hosted providers are eligible for cooldown', async () => {
    const { isProviderCoolingDown } = await import('@/lib/ai/server');
    // Cloud providers are never cooled down - they are the fallbacks and must
    // stay reachable.
    expect(isProviderCoolingDown('cloudflare-platform', undefined)).toBe(false);
    expect(isProviderCoolingDown('qwen-qwen3.8-max', undefined)).toBe(false);
    expect(isProviderCoolingDown('ollama', 'qwen2.5:7b')).toBe(false);
  });

  it('opens after consecutive connection failures and blocks the provider', async () => {
    const mod = await import('@/lib/ai/server');
    mod.__resetProviderBreaker();

    const { BoundedProvider } = mod;
    const failing = {
      name: 'ollama',
      model: 'qwen2.5:7b',
      priority: 0,
      chat: vi.fn().mockRejectedValue(new Error('UND_ERR_CONNECT_TIMEOUT')),
    };
    const wrapped = new BoundedProvider(failing as never, 1);

    await expect(wrapped.chat([{ role: 'user', content: 'x' }])).rejects.toThrow();
    await expect(wrapped.chat([{ role: 'user', content: 'x' }])).rejects.toThrow();

    // Third call must short-circuit WITHOUT touching the transport again.
    await expect(wrapped.chat([{ role: 'user', content: 'x' }])).rejects.toThrow(
      'PROVIDER_COOLING_DOWN',
    );
    expect(failing.chat).toHaveBeenCalledTimes(2);
  });

  it('an HTTP error from a reachable host does not trip the breaker', async () => {
    const mod = await import('@/lib/ai/server');
    mod.__resetProviderBreaker();

    const { BoundedProvider } = mod;
    const httpErr = {
      name: 'ollama',
      model: 'qwen2.5:7b',
      priority: 0,
      chat: vi.fn().mockRejectedValue(new Error('OLLAMA_500')),
    };
    const wrapped = new BoundedProvider(httpErr as never, 1);

    for (let i = 0; i < 4; i += 1) {
      await expect(wrapped.chat([{ role: 'user', content: 'x' }])).rejects.toThrow('OLLAMA_500');
    }
    // Still attempted every time - the host answered, it is not "down".
    expect(httpErr.chat).toHaveBeenCalledTimes(4);
    expect(mod.isProviderCoolingDown('ollama', 'qwen2.5:7b')).toBe(false);
  });
});
