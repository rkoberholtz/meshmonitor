/**
 * Pinch-zoom must stay available (WCAG 2.2 SC 1.4.4, Resize Text), and turning
 * it on must not bring back iOS Safari's zoom-on-focus, which it applies to any
 * text field under 16px. The old viewport meta suppressed both at once.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const html = readFileSync(resolve('index.html'), 'utf8');
const appCss = readFileSync(resolve('src/App.css'), 'utf8');

describe('viewport zoom', () => {
  const content = /<meta name="viewport" content="([^"]*)"/.exec(html)?.[1] ?? '';

  it('does not block or cap zooming', () => {
    expect(content).toContain('width=device-width');
    expect(content).not.toMatch(/user-scalable\s*=\s*(no|0)/);
    expect(content).not.toMatch(/maximum-scale/);
  });

  it('keeps viewport-fit=cover, which the safe-area insets depend on', () => {
    expect(content).toContain('viewport-fit=cover');
  });

  it('holds text fields at 16px on phones and on wider touch devices', () => {
    const rule = /@media \(max-width: 768px\), \(hover: none\) and \(pointer: coarse\) \{\s*input:not\([^{]*,\s*textarea,\s*select \{\s*font-size: max\(16px, 1rem\) !important;/;
    expect(appCss).toMatch(rule);
  });
});
