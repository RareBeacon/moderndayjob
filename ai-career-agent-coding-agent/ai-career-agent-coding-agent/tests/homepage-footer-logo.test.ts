import { readFileSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';

it('serves the optimized footer logo on the homepage', () => {
  const src = readFileSync('app/HomeClient.tsx', 'utf8');
  expect(src).toContain('/assets/logos/jobiest-footer-logo.webp');
  expect(statSync('public/assets/logos/jobiest-footer-logo.webp').size)
    .toBeLessThan(statSync('public/assets/logos/jobiest-footer-logo.png').size);
});
