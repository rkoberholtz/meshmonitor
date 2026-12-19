/** Start with every Layers group open, for tests about the rows rather than the folding. */
import { OPEN_KEY } from '../map/LayerGroup';

export function openEveryLayerGroup(): void {
  localStorage.setItem(OPEN_KEY, JSON.stringify(['base', 'nodes', 'links', 'analysis', 'overlays', 'filters']));
}
