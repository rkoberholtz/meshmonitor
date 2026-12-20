/**
 * Serve every `/api/*` request from the Athens fixture (no backend runs), and
 * refuse the socket.io connection so the app stays on its polling path.
 *
 * The boards are drawn with the device icons, so a viewer who chose no
 * navigation gets those here, as in the unit tests. A spec for the labelled
 * menu (the default) sets `workspace.navigation` in its preferences.
 */
import type { Page } from '@playwright/test';
import { fixtureApi, type FixtureHandler } from '../../src/workspace/__fixtures__/fixtureApi';

function withIcons(body: string): string {
  const reply = JSON.parse(body);
  if (reply?.data?.preferences) reply.data.preferences = { 'workspace.navigation': 'icons', ...reply.data.preferences };
  return JSON.stringify(reply);
}

export async function routeFixtures(
  page: Page,
  overrides?: Partial<Record<string, FixtureHandler>>,
): Promise<void> {
  const api = fixtureApi(overrides);
  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const res = api(request.url(), { method: request.method(), body: request.postData() ?? undefined });
    if (!res) {
      await route.fulfill({ status: 404, json: { error: `No fixture for ${request.method()} ${request.url()}` } });
      return;
    }
    let body = await res.text();
    if (res.ok && request.method() === 'GET' && new URL(request.url()).pathname.endsWith('/api/user/preferences')) body = withIcons(body);
    await route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body });
  });
  await page.route('**/socket.io/**', (route) => route.abort());
}
