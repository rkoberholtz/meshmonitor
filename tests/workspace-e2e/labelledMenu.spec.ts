/**
 * The labelled menu, the navigation a viewer gets who chose none, and the
 * MeshCore pages that share the Meshtastic layouts. Every other spec runs with
 * the device icons (fixtureRoutes).
 */
import { expect, test, type Page } from '@playwright/test';
import { BOARDS } from './boards';
import { routeFixtures } from './fixtureRoutes';
import { MC } from '../../src/workspace/__fixtures__/meshcoreKeys';

const HELTEC = '/source/src-heltec';
const G2 = '/source/src-g2';
const PREFS = { 'GET /api/user/preferences': () => ({ success: true, data: { preferences: { layout: 'workspace', 'workspace.navigation': 'menu' } } }) };
const meshcore = BOARDS.find((b) => b.id === '8-16-meshcore-home')!.fixtures;
const DESKTOP = { width: 1280, height: 800 };
const TABLET = { width: 820, height: 1180 };
const PHONE = { width: 390, height: 844 };

async function open(page: Page, path: string) {
  await routeFixtures(page, { ...(path.startsWith(HELTEC) ? meshcore : {}), ...PREFS });
  await page.goto(path);
}
const menu = (page: Page) => page.getByRole('navigation', { name: 'Main' });
const noSidewaysScroll = (page: Page) => expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test.describe('desktop', () => {
  test.use({ viewport: DESKTOP, colorScheme: 'dark' });

  for (const path of ['nodes', 'map', 'channel/1', `dm/${MC.glyfada}`, 'packets', 'settings/contacts']) {
    test(`MeshCore ${path.split('/')[0]}: one menu, with the adverts in it and nowhere else`, async ({ page }) => {
      await open(page, `${HELTEC}/${path}`);
      await expect(menu(page).getByRole('button', { name: 'Flood advert' })).toBeVisible();
      // A map fills its page and has no title.
      await expect(path === 'map' ? page.getByRole('button', { name: 'Layers' }) : page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('button', { name: 'Flood advert' })).toHaveCount(1);
      await expect(page.getByRole('navigation', { name: 'Devices' })).toHaveCount(0);
      await noSidewaysScroll(page);
    });
  }

  test('a MeshCore map lists its nodes, and the search filters the list', async ({ page }) => {
    await open(page, `${HELTEC}/map`);
    const rows = page.getByRole('list', { name: 'On the map' }).getByRole('button');
    await expect(rows.first()).toBeVisible();
    const all = await rows.count();
    await page.getByRole('searchbox').first().fill('glyf');
    await expect.poll(() => rows.count()).toBeLessThan(all);
    await expect(rows.first()).toContainText('Glyfada');
  });

  test('Channels with no channel named opens one', async ({ page }) => {
    await open(page, `${G2}/channels`);
    await expect(page).toHaveURL(/\/source\/src-g2\/channel\/0$/);
    await expect(page.getByRole('heading', { level: 1, name: /LongFast/ })).toBeVisible();
  });

  test('page titles are one size and start at one height', async ({ page }) => {
    await open(page, `${G2}/nodes`);
    const seen = new Set<string>();
    for (const path of [`${G2}/nodes`, `${G2}/dashboard`, `${G2}/automation`, `${G2}/channel/0`, `${G2}/packetmonitor`]) {
      await page.goto(path);
      const title = page.getByRole('heading', { level: 1 });
      await expect(title).toBeVisible();
      seen.add(await title.evaluate((e) => `${getComputedStyle(e).fontSize} at ${Math.round(e.getBoundingClientRect().top)}`));
    }
    expect([...seen]).toHaveLength(1);
  });
});

test.describe('tablet held upright', () => {
  test.use({ viewport: TABLET, colorScheme: 'dark' });

  test('the slim menu keeps the page names and the adverts', async ({ page }) => {
    await open(page, `${HELTEC}/nodes`);
    await expect(menu(page).getByRole('link', { name: /Packet Monitor/ })).toBeVisible();
    await menu(page).getByRole('button', { name: 'Advert' }).click();
    await expect(page.getByRole('menuitem', { name: /Flood advert/ })).toBeVisible();
    await noSidewaysScroll(page);
  });
});

test.describe('phone', () => {
  test.use({ viewport: PHONE, colorScheme: 'dark' });

  test('page tabs, with the open page lit', async ({ page }) => {
    await open(page, `${HELTEC}/dms`);
    const tabs = page.getByRole('navigation', { name: 'Tabs' });
    await expect(tabs.getByRole('link')).toHaveCount(5);
    await expect(tabs.getByRole('link', { name: /Messages/ })).toHaveAttribute('aria-current', 'page');
    await noSidewaysScroll(page);
  });

  for (const path of [`${HELTEC}/nodes`, `${G2}/nodes`]) {
    test(`${path}: names are not cut off`, async ({ page }) => {
      await open(page, path);
      const name = page.getByText('Lycabettus Repeater', { exact: true }).first();
      await expect(name).toBeVisible();
      expect(await name.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
      await noSidewaysScroll(page);
    });
  }
});
