/**
 * The navigation of a viewer who never chose one on You › Layout: the labelled
 * menu in this fork. In a module of its own so the test setup can load it
 * alone: the suites written for the device icons run with those.
 */
export type NavStyle = 'icons' | 'menu';

export const DEFAULT_NAV_STYLE: NavStyle = 'menu';

let current: NavStyle = DEFAULT_NAV_STYLE;
export const defaultNavStyle = () => current;
export function setDefaultNavStyleForTests(style: NavStyle): void {
  current = style;
}
