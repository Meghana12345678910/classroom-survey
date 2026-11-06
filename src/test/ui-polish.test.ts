// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
function luminance(hex: string) {
  const rgb = hex
    .match(/[a-f\d]{2}/gi)!
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
it('uses readable high-contrast body and error colors from the stylesheet', () => {
  expect(css).toContain('color: #0f172a');
  expect(css).toContain('background: #f8fafc');
  expect(contrast('0f172a', 'f8fafc')).toBeGreaterThan(4.5);
  expect(css).toContain('color: #991b1b');
  expect(css).toContain('background: #fef2f2');
  expect(contrast('991b1b', 'fef2f2')).toBeGreaterThan(4.5);
});
it('provides a contrasting focus indicator on the white and light page backgrounds', () => {
  expect(css).toContain('outline: 3px solid #1d4ed8');
  expect(contrast('1d4ed8', 'ffffff')).toBeGreaterThan(3);
  expect(contrast('1d4ed8', 'f8fafc')).toBeGreaterThan(3);
});
it('keeps the skip link visible on focus and QR sizing bounded by viewport and container', () => {
  expect(css).toMatch(/\.skip-link:focus\s*{\s*transform: translateY\(0\)/);
  expect(css).toContain('width: min(100%, 65svh, 48rem)');
  expect(css).toContain('@media (max-width: 400px)');
});
