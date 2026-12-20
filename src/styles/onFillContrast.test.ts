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
/** The Workspace's own roles: the accent and status colours as text. */
const workspaceCss = read('src/workspace/styles/tokens.css');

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

function themes(css = appCss): Record<string, Vars> {
  let root: Vars = {};
  const named: Record<string, Vars> = {};
  for (const [, name, body] of css.matchAll(/:root(?:\[data-theme='([\w-]+)'\])?\s*\{([^}]*)\}/g)) {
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
        // A swatch or a dot is a bare colour sample: it holds no text.
        .filter((line) => /background:[^}]*(?:colorToken|avatarToken|--device-)/.test(line) && !/swatch|styles\.dot/.test(line))
        .map((line) => `${f}: ${line.trim()}`));
    expect(wrong).toEqual([]);
  });
});

describe('accent and status colours as Workspace text', () => {
  const ROLES = ['accent', 'accent-alt', 'success', 'error', 'danger', 'warning', 'caution', 'info'];
  const all = themes(`${appCss}\n${workspaceCss}`);

  /** The warning role leans toward the text colour where a theme sets none of its own. */
  const textColour = (vars: Vars, role: string): string => {
    const mix = /^color-mix\(in srgb, var\((--[\w-]+)\) (\d+)%, var\((--[\w-]+)\)\)$/.exec(vars[`--ws-${role}-text`]);
    if (!mix) return hex(vars, `--ws-${role}-text`);
    const parts = (c: string) => (c.match(/[\da-f]{2}/gi) ?? []).map((x) => parseInt(x, 16));
    const [a, b] = [parts(hex(vars, mix[1])), parts(hex(vars, mix[3]))];
    return `#${a.map((x, i) => Math.round((x * Number(mix[2])) / 100 + b[i] * (1 - Number(mix[2]) / 100)).toString(16).padStart(2, '0')).join('')}`;
  };

  it.each(Object.keys(all).filter((n) => n !== 'base'))('reaches 4.5:1 on every page background in %s', (name) => {
    const low = ROLES.flatMap((role) => ['bg', 'bg-raised', 'bg-sunken', 'surface'].flatMap((bg) => {
      const ratio = contrast(textColour(all[name], role), hex(all[name], `--color-${bg}`));
      return ratio >= 4.5 ? [] : [`${role} on ${bg}: ${ratio.toFixed(2)}`];
    }));
    expect(low).toEqual([]);
  });

  it('are the only ones the Workspace writes in', () => {
    const raw = new RegExp(`(?:^|[;\\s])color\\s*:\\s*var\\(--color-(?:${ROLES.join('|')})\\)`);
    const wrong = cssFiles
      .filter((f) => f.startsWith('src/workspace/'))
      .flatMap((f) => [...read(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => raw.test(body)).map(([, selector]) => `${f} ${selector.trim()}`));
    expect(wrong).toEqual([]);
  });
});

describe('text under the pointer in the Workspace', () => {
  const all = themes(`${appCss}\n${workspaceCss}`);
  const hovered = cssFiles
    .filter((f) => f.startsWith('src/workspace/'))
    .flatMap((f) => [...read(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selector]) => selector.includes(':hover'))
      .map(([, selector, body]) => ({ at: `${f} ${selector.trim().replace(/\s+/g, ' ')}`, body })));

  it('a hovered row takes the surface every text colour is tuned for', () => {
    for (const [name, vars] of Object.entries(all)) expect(vars['--ws-hover'], name).toBe('var(--color-surface)');
    expect(hovered.filter(({ body }) => /background[^;]*var\(--color-surface-hover\)/.test(body)).map(({ at }) => at)).toEqual([]);
  });

  it.each(Object.keys(all).filter((n) => n !== 'base'))('a hovered button keeps its text at 4.5:1 in %s', (name) => {
    expect(contrast(hex(all[name], '--color-text'), hex(all[name], '--ws-hover-control'))).toBeGreaterThanOrEqual(4.5);
  });

  it('a hovered button writes in the text colour', () => {
    const wrong = hovered.filter(({ body }) => body.includes('var(--ws-hover-control)') && !/(?:^|[;\s])color\s*:\s*var\(--color-text\)/.test(body));
    expect(wrong.map(({ at }) => at)).toEqual([]);
  });
});
