/** Accept only unambiguous same-origin relative destinations. */
export function safeInternalPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  if (/[\\\x00-\x1f\x7f]/.test(value)) return null;
  try {
    const base = 'https://internal.invalid';
    const parsed = new URL(value, base);
    if (parsed.origin !== base) return null;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return null;
  }
}
