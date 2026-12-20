/**
 * The device map's toolbar: Layers, and while the node list is hidden its
 * filters (`MapFilters`): the node filter (shared with Nodes,
 * as today's list filter), today's quick age window, More filters (the
 * NodeFiltersSheet Nodes uses, on the same filters). `MapControls` are the map's own buttons: fit all
 * nodes and Measure Distance, both from today's Map controls panel.
 */
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import NodeQuickAgeFilter from '../../components/NodeQuickAgeFilter';
import { useSettings } from '../../contexts/SettingsContext';
import { useUI } from '../../contexts/UIContext';
import styles from './DeviceMap.module.css';

export interface MapToolbarProps {
  layersOpen: boolean;
  onLayers(): void;
  /** Before Layers: the filters and the button that brings the node list back, while it is hidden. */
  children?: ReactNode;
}

/** Today's node list filter (shared with Nodes): the toolbar's search, and the phone map's search pill. */
export function MapSearch({ className = styles.search }: { className?: string }) {
  const { t } = useTranslation();
  const { nodesNodeFilter, setNodesNodeFilter } = useUI();
  return (
    <label className={className}>
      <UiIcon name="search" size={18} />
      <input
        type="search"
        value={nodesNodeFilter}
        onChange={(e) => setNodesNodeFilter(e.target.value)}
        placeholder={t('nodes.filter_placeholder')}
        aria-label={t('nodes.filter_title')}
      />
    </label>
  );
}

/** The search, the age window and More filters: in the docked list, or on the toolbar while the list is hidden. */
export function MapFilters() {
  const { t } = useTranslation();
  const { maxNodeAgeHours } = useSettings();
  const { setShowNodeFilterPopup } = useUI();
  return (
    <>
      <MapSearch />
      <span className={styles.chip}>
        <NodeQuickAgeFilter settingsHours={maxNodeAgeHours} />
      </span>
      <button type="button" className={styles.chip} title={t('nodes.filter_title')} onClick={() => setShowNodeFilterPopup(true)}>
        <UiIcon name="filter" size={16} />
        {t('workspace.map.more_filters')}
      </button>
    </>
  );
}

export default function MapToolbar({ layersOpen, onLayers, children }: MapToolbarProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.toolbar}>
      {children}
      <span className={styles.spacer} />
      <button type="button" className={styles.chip} aria-pressed={layersOpen} onClick={onLayers}>
        <UiIcon name="map" size={16} />
        {t('workspace.map.layers')}
      </button>
    </div>
  );
}

export interface MapControlsProps {
  canFit: boolean;
  onFit(): void;
  measureActive: boolean;
  /** Today's gate: no measuring in 3D, or with fewer than two positioned nodes. */
  measureDisabled: boolean;
  onMeasure(active: boolean): void;
  /** Opens the map's context menu at the centre: the keyboard path to it (3.6). */
  onMenu?(): void;
  /** Further buttons, above the others (the MeshCore map's Add local marker). */
  children?: ReactNode;
}

export function MapControls({ canFit, onFit, measureActive, measureDisabled, onMeasure, onMenu, children }: MapControlsProps) {
  const { t } = useTranslation();
  return (
    <div className={styles.controls}>
      {children}
      {onMenu && (
        <button type="button" className={styles.control} onClick={onMenu} aria-label={t('workspace.map_edit.menu')} title={t('workspace.map_edit.menu')}>
          <UiIcon name="target" size={20} />
        </button>
      )}
      <button type="button" className={styles.control} onClick={onFit} disabled={!canFit} aria-label={t('workspace.map.fit_all')} title={t('workspace.map.fit_all')}>
        <UiIcon name="fitBounds" size={20} />
      </button>
      <button
        type="button"
        className={styles.control}
        aria-pressed={measureActive}
        disabled={measureDisabled}
        onClick={() => onMeasure(!measureActive)}
        aria-label={t('workspace.map.measure')}
        title={t('workspace.map.measure')}
      >
        <UiIcon name="ruler" size={20} />
      </button>
    </div>
  );
}
