/**
 * Device Configuration pages are one column, as Global Settings is: side by
 * side, cards and labels were squeezed beside the menu and the settings list.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(resolve('src/workspace', file), 'utf8');
/** Every rule for exactly this selector, joined. */
const rule = (css: string, selector: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].split(',').some((s) => s.trim() === selector))
    .map((m) => m[2])
    .join('');

describe('Device Configuration pages', () => {
  it.each([
    ['Modules', 'settings/CategoryPage.module.css', '.list'],
    ['Modules', 'settings/CategoryPage.module.css', '.list[data-columns]'],
    ['Channels', 'settings/categories/SettingsPages.module.css', '.slots'],
    ['Share and import', 'settings/categories/SettingsPages.module.css', '.twoUp'],
    ['MQTT bridge', 'settings/categories/MqttBridge.module.css', '.columns'],
    ['MeshCore joined pages', 'meshcore/settings/McSettings.module.css', '.part'],
    ['MeshCore repeater settings', 'meshcore/remote/McRemote.module.css', '.columns'],
    ['MeshCore Console', 'meshcore/remote/McRemote.module.css', '.consoleColumns'],
  ])('%s (%s %s) puts nothing side by side', (_page, file, selector) => {
    const body = rule(read(file), selector);
    const columns = [...body.matchAll(/grid-template-columns:([^;]+);/g)].map((m) => m[1].trim());
    expect(columns.filter((c) => c !== 'minmax(0, 1fr)')).toEqual([]);
    expect(body).not.toMatch(/flex-wrap/);
  });
});
