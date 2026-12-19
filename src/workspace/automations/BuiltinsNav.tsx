/**
 * Every built-in of a Meshtastic device beside the one that is open (desktop):
 * grouped as the Built-ins page groups them, each with its saved state. Links only: a switch is on the built-in's own page.
 * Leaving a page with unsaved edits asks first, as every link does (LeaveGuard).
 */
import { useId } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { UseQueryResult } from '@tanstack/react-query';
import type { Values } from '../meshcore/automations/builtins';
import { GROUPS, type MeshtasticBuiltin } from './builtins';
import styles from './BuiltinsNav.module.css';

interface Props {
  base: string;
  table: MeshtasticBuiltin[];
  results: Array<UseQueryResult<Values>>;
  openId: string;
}

export default function BuiltinsNav({ base, table, results, openId }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const state = (b: MeshtasticBuiltin, v?: Values) =>
    v ? (b.value?.(v) ?? t(b.isOn(v) ? 'workspace.meshcore.auto.on' : 'workspace.meshcore.auto.off')) : null;
  const groups = GROUPS.map((g) => ({
    g,
    items: table.map((b, i) => ({ b, v: results[i]?.data })).filter(({ b }) => b.group === g),
  }));
  return (
    <nav className={styles.nav} aria-label={t('workspace.automations.builtins')}>
      {groups.map(({ g, items }) => (
        <section key={g}>
          <h2 className={styles.group} id={`${id}-${g}`}>{t(`workspace.automations.group.${g}`)}</h2>
          <ul className={styles.list} aria-labelledby={`${id}-${g}`}>
            {items.map(({ b, v }) => (
              <li key={b.id}>
                <Link className={styles.row} to={`${base}/${b.id}`} aria-current={b.id === openId ? 'page' : undefined}>
                  <span>{b.title}</span>
                  <span className={styles.state}>{state(b, v)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  );
}
