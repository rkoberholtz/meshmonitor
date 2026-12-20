/**
 * One group of the Layers drawer (board f2-layers, ds2): a heading that folds
 * it and says how much of it is on, its rows, and the less-used rows behind
 * "N more". Which groups are open is remembered per browser. A toggle row is today's switch with
 * today's label; a custom row is one of today's composite controls (age
 * slider, aircraft, packet flights, ducting) placed as is.
 */
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import styles from './LayersDrawer.module.css';

export interface LayerToggle {
  kind: 'toggle';
  id: string;
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
  disabled?: boolean;
  /** Today's tooltip (e.g. "Not available in 3D"). */
  title?: string;
  /** A colour dot before the label (GeoJSON layers). */
  swatch?: string;
  /** Shown under the row while it is on (sub-toggles, the legend). */
  children?: ReactNode;
}

export interface LayerCustom {
  kind: 'custom';
  id: string;
  /** Named in the "N more" summary. */
  label: string;
  node: ReactNode;
  /** Whether the control is drawing something, for the group's count; leave it out for one that is not on or off. */
  on?: boolean;
}

export type LayerItem = LayerToggle | LayerCustom;

export interface LayerGroupSpec {
  id: string;
  title: string;
  items: LayerItem[];
  /** The less-used rows, folded behind "N more". */
  more?: LayerItem[];
  /** Beside the title in place of the count (the base map's name). */
  summary?: string;
}

export const OPEN_KEY = 'mm.workspace.openLayerGroups';
/** The groups people change most; the rest start folded. */
const DEFAULT_OPEN = ['links', 'analysis', 'filters'];

function readOpen(): string[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(OPEN_KEY) ?? 'null');
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : DEFAULT_OPEN;
  } catch {
    return DEFAULT_OPEN;
  }
}

function useGroupOpen(id: string): [boolean, () => void] {
  const [open, setOpen] = useState(() => readOpen().includes(id));
  const toggle = () => {
    setOpen(!open);
    try {
      // Read again: the other groups keep their own state and may have written since.
      const others = readOpen().filter((other) => other !== id);
      window.localStorage.setItem(OPEN_KEY, JSON.stringify(open ? others : [...others, id]));
    } catch {
      // Storage blocked (private mode): the group still folds for this visit.
    }
  };
  return [open, toggle];
}

export function LayerRow({ item }: { item: LayerItem }) {
  if (item.kind === 'custom') return <li className={styles.custom}>{item.node}</li>;
  return (
    <li className={styles.item}>
      <label className={styles.row} title={item.title}>
        {item.swatch && <span className={styles.swatch} style={{ background: item.swatch }} aria-hidden="true" />}
        <span className={styles.label}>{item.label}</span>
        <input
          type="checkbox"
          role="switch"
          className={styles.switch}
          checked={item.checked}
          disabled={item.disabled}
          onChange={(e) => item.onChange(e.target.checked)}
        />
      </label>
      {item.checked && item.children && <div className={styles.sub}>{item.children}</div>}
    </li>
  );
}

/** A sub-toggle under its parent row (Traceroute-Confirmed Links, Points only). */
export function SubToggle({ label, title, checked, onChange }: { label: string; title?: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <li>
      <label className={styles.row} title={title}>
        <span className={styles.label}>{label}</span>
        <input type="checkbox" role="switch" className={styles.switch} checked={checked} onChange={(e) => onChange(e.target.checked)} />
      </label>
    </li>
  );
}

export default function LayerGroup({ group }: { group: LayerGroupSpec }) {
  const { t } = useTranslation();
  const [showMore, setShowMore] = useState(false);
  const [open, toggleOpen] = useGroupOpen(group.id);
  const more = group.more ?? [];
  if (group.items.length === 0 && more.length === 0) return null;
  const states = [...group.items, ...more].map((i) => (i.kind === 'toggle' ? i.checked : i.on)).filter((on) => on !== undefined);
  const on = states.filter(Boolean).length;
  const summary = group.summary ?? (states.length === 0 ? null : on === 0 ? t('workspace.map.group_off') : t('workspace.map.group_on', { on, total: states.length }));
  return (
    <section className={styles.group} aria-labelledby={`layers-${group.id}`}>
      <h3 className={styles.groupTitle}>
        <button type="button" className={styles.groupToggle} aria-expanded={open} aria-controls={`layers-${group.id}-rows`} onClick={toggleOpen}>
          <UiIcon name={open ? 'chevronDown' : 'chevronRight'} size={16} />
          <span id={`layers-${group.id}`} className={styles.label}>{group.title}</span>
          {summary && <span className={styles.summary}>{summary}</span>}
        </button>
      </h3>
      <ul id={`layers-${group.id}-rows`} className={styles.card} hidden={!open}>
        {group.items.map((item) => <LayerRow key={item.id} item={item} />)}
        {showMore && more.map((item) => <LayerRow key={item.id} item={item} />)}
        {more.length > 0 && (
          <li className={styles.item}>
            <button type="button" className={styles.more} aria-expanded={showMore} onClick={() => setShowMore((v) => !v)}>
              <span className={styles.label}>
                {showMore
                  ? t('workspace.map.fewer')
                  : `${t('workspace.map.more', { count: more.length })} · ${more.map((i) => i.label).join(', ')}`}
              </span>
              <UiIcon name={showMore ? 'chevronUp' : 'chevronDown'} size={16} />
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
