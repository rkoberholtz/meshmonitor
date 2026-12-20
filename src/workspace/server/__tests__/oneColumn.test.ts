/**
 * Global Settings pages are one column: side by side, labels wrapped a word
 * per line beside the menu and the settings list.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const DIR = resolve('src/workspace/server');

describe('Global Settings pages', () => {
  it.each(readdirSync(DIR).filter((f) => f.endsWith('Page.tsx')))('%s does not use the two-column layout', (file) => {
    expect(readFileSync(resolve(DIR, file), 'utf8')).not.toMatch(/\bprefs\.columns?\b/);
  });

  it('script cards are one per row', () => {
    const css = readFileSync(resolve(DIR, 'Server.module.css'), 'utf8');
    expect(/\.scriptGrid \{([^}]*)\}/.exec(css)?.[1]).toContain('grid-template-columns: minmax(0, 1fr);');
  });
});
