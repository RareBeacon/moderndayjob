import { describe, expect, it } from 'vitest';
import { safeInternalPath } from '@/lib/auth/safe-redirect';

describe('auth redirect boundaries', () => {
  it.each(['/\\example.com', '/\t/example.com', '//example.com', 'https://example.com', '/\n/example.com'])('rejects %j', (value) => {
    expect(safeInternalPath(value)).toBeNull();
  });
  it.each(['/dashboard', '/generate?template=executive', '/pricing#plans'])('keeps internal %j', (value) => {
    expect(safeInternalPath(value)).toBe(value);
  });
});
