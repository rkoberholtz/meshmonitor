/**
 * Every text role must be readable on every surface it sits on, in each
 * built-in theme: WCAG 2.2 SC 1.4.3, 4.5:1. Disabled text is exempt there, but
 * still has to be visible, so it is held to 3:1.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const appCss = readFileSync(resolve('src/App.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const SURFACES = ['bg', 'bg-raised', 'bg-sunken', 'surface'];
/** Strongest first. */
const TEXT: [role: string, minimum: number][] = [
  ['text', 4.5],
  ['text-muted', 4.5],
  ['text-subtle', 4.5],
  ['text-faint', 4.5],
  ['text-disabled', 3],
];

const themes = [...appCss.matchAll(/:root\[data-theme='([\w-]+)'\]\s*\{([^}]*)\}/g)].map(
  ([, name, body]) =>
    [name, Object.fromEntries([...body.matchAll(/--color-([\w-]+)\s*:\s*(#[\da-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]))] as const,
);

function luminance(color: string): number {
  const [r, g, b] = (color.match(/[\da-f]{2}/gi) ?? []).map((c) => {
    const v = parseInt(c, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('text contrast', () => {
  it('reads every built-in theme', () => {
    expect(themes.length).toBe(15);
  });

  it.each(themes)('is readable on every surface in %s', (_name, vars) => {
    const low = TEXT.flatMap(([role, minimum]) =>
      SURFACES.flatMap((surface) => {
        const ratio = contrast(vars[role], vars[surface]);
        return ratio >= minimum ? [] : [`${role} on ${surface}: ${ratio.toFixed(2)}, needs ${minimum}`];
      }),
    );
    expect(low).toEqual([]);
  });

  it.each(themes)('keeps the roles in order of strength in %s', (_name, vars) => {
    const onBg = TEXT.map(([role]) => contrast(vars[role], vars.bg));
    expect(onBg).toEqual([...onBg].sort((a, b) => b - a));
  });
});
