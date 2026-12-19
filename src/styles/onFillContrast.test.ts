/**
 * Text painted on a filled control (button, badge) must be readable in every
 * built-in theme: WCAG 2.2 SC 1.4.3, 4.5:1. One fixed colour cannot do it.
 * Black fails on the deep accents of the light themes, white on the pastels of
 * the dark ones, so each fill has its own text token.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const read = (file: string) => readFileSync(resolve(file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const appCss = read('src/App.css');

/** Fill role -> the token for text on it. */
const TEXT_ON: Record<string, string> = {
  '--color-accent': '--color-accent-text',
  '--color-accent-hover': '--on-accent-hover',
  '--color-accent-alt': '--on-accent-alt',
  '--color-success': '--on-success',
  '--color-error': '--on-error',
  '--color-danger': '--on-danger',
  '--color-warning': '--on-warning',
  '--color-caution': '--on-caution',
  '--color-info': '--on-info',
  ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`--device-${i + 1}`, `--on-device-${i + 1}`])),
};

type Vars = Record<string, string>;

function themes(): Record<string, Vars> {
  let root: Vars = {};
  const named: Record<string, Vars> = {};
  for (const [, name, body] of appCss.matchAll(/:root(?:\[data-theme='([\w-]+)'\])?\s*\{([^}]*)\}/g)) {
    const vars = Object.fromEntries([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
    if (name) named[name] = { ...named[name], ...vars };
    else root = { ...root, ...vars };
  }
  // 'base' is the plain :root, which holds the fallbacks but no palette.
  return Object.fromEntries([['base', root], ...Object.entries(named).map(([n, v]) => [n, { ...root, ...v }])]);
}

function hex(vars: Vars, token: string): string {
  const value = vars[token];
  const ref = /^var\((--[\w-]+)\)$/.exec(value ?? '');
  return ref ? hex(vars, ref[1]) : value;
}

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

const cssFiles = readdirSync(resolve('src'), { recursive: true, encoding: 'utf8' })
  .filter((f) => f.endsWith('.css'))
  .map((f) => `src/${f}`);

/** Every rule that fills with one role, with the text colour it sets, if any. */
const filled = cssFiles.flatMap((file) =>
  [...read(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selector, body]) => {
    const fill = /(?:^|[;\s])background(?:-color)?\s*:\s*var\((--(?:color|device)-[\w-]+)\)/.exec(body)?.[1];
    if (!fill || !(fill in TEXT_ON)) return [];
    const color = /(?:^|[;\s])color\s*:\s*([^;]+?)\s*(?:!important)?\s*(?:;|$)/.exec(body)?.[1];
    return [{ at: `${file} ${selector.trim().replace(/\s+/g, ' ')}`, fill, color }];
  }),
);

describe('text on filled controls', () => {
  const all = themes();

  it('reads every built-in theme', () => {
    expect(Object.keys(all).length).toBeGreaterThan(14);
  });

  it.each(Object.keys(all).filter((n) => n !== 'base'))('reaches 4.5:1 on every fill in %s', (name) => {
    const low = Object.entries(TEXT_ON).flatMap(([fill, text]) => {
      const ratio = contrast(hex(all[name], fill), hex(all[name], text));
      return ratio >= 4.5 ? [] : [`${text} on ${fill}: ${ratio.toFixed(2)}`];
    });
    expect(low).toEqual([]);
  });

  it('lets a custom theme keep deciding through its accent text colour', () => {
    for (const token of Object.values(TEXT_ON)) {
      // Device squares have their own hues, which a custom theme's accent says nothing about.
      if (token === '--color-accent-text' || token.startsWith('--on-device-')) continue;
      expect(all.base[token], token).toBe('var(--color-accent-text)');
    }
  });

  it('never pairs a fill with another fill\'s text token, or with fixed white', () => {
    const tokens = Object.values(TEXT_ON).map((t) => `var(${t})`);
    const wrong = filled.filter(
      ({ fill, color }) =>
        color !== undefined &&
        (/^(white|#fff|#ffffff)$/i.test(color) || (tokens.includes(color) && color !== `var(${TEXT_ON[fill]})`)),
    );
    expect(wrong.map((w) => `${w.at}: ${w.color}`)).toEqual([]);
  });

  it('sets the text colour again where hovering changes the fill', () => {
    const missing = filled.filter(
      ({ at, fill, color }) => ['--color-accent-hover', '--color-danger'].includes(fill) && at.includes(':hover') && !color,
    );
    expect(missing.map((m) => m.at)).toEqual([]);
  });

  // Page background colours were the Workspace's text on fills: they pass on a dark theme's pastels and fail on most light fills.
  it('the Workspace never writes in a page background colour', () => {
    const wrong = cssFiles
      .filter((f) => f.startsWith('src/workspace/'))
      .flatMap((f) => [...read(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, , body]) => /(?:^|[;\s])color\s*:\s*var\(--color-bg(?:-\w+)?\)/.test(body))
        .map(([, selector]) => `${f} ${selector.trim()}`));
    expect(wrong).toEqual([]);
  });

  it('a device square takes its text colour from deviceFill, not a bare background', () => {
    const wrong = readdirSync(resolve('src/workspace'), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx') && !f.includes('__tests__'))
      .flatMap((f) => readFileSync(resolve('src/workspace', f), 'utf8').split('\n')
        // A swatch is a bare colour sample: it holds no text.
        .filter((line) => /background:[^}]*(?:colorToken|avatarToken|--device-)/.test(line) && !line.includes('swatch'))
        .map((line) => `${f}: ${line.trim()}`));
    expect(wrong).toEqual([]);
  });
});
