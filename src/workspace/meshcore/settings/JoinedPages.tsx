/**
 * A MeshCore device's pages that hold more than one of today's sections,
 * because each was a setting or two about the same subject. Every part keeps
 * its own rows, saves and grants; a part shows when its section does today.
 * Their save docks are one (McDockGroup).
 */
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../contexts/AuthContext';
import type { CategoryProps } from '../../settings/categories';
import { SettingsCategoryContext, useSettingsCategory } from '../../settings/kit/useFieldRegistry';
import { LocationCategory, NameCategory, TxPowerCategory } from './DeviceCategories';
import { PathScopeCategory, SenderNamesCategory } from './CompanionCategories';
import { ReactionsCategory, RegionsCategory, RequiredRepeatersCategory } from './MeshMonitorCategories';
import RadioCategory from './RadioCategory';
import { DeviceNotes, McDockGroup } from './mcShared';
import { useMcDevice } from './useMcDevice';
import styles from './McSettings.module.css';

/** One part under its name; `where` says which side it saves to, on a page that has both. */
function Part({ title, where, readOnly, children }: { title: string; where?: string; readOnly: boolean; children: ReactNode }) {
  const id = useId();
  const category = useSettingsCategory();
  return (
    <section className={styles.part} aria-labelledby={id}>
      <div className={styles.partHead}>
        <h2 className={styles.heading} id={id}>{title}</h2>
        {where && <span className={styles.muted}>{where}</span>}
      </div>
      <SettingsCategoryContext.Provider value={{ categoryId: category?.categoryId ?? '', readOnly }}>{children}</SettingsCategoryContext.Provider>
    </section>
  );
}

export function NameLocationCategory(props: CategoryProps) {
  const { t } = useTranslation();
  return (
    <McDockGroup>
      <DeviceNotes page />
      <Part title={t('meshcore.config.name_label')} readOnly={props.readOnly}><NameCategory {...props} /></Part>
      <Part title={t('workspace.meshcore.settings.location')} readOnly={props.readOnly}><LocationCategory {...props} /></Part>
    </McDockGroup>
  );
}

export function RadioPowerCategory(props: CategoryProps) {
  const { t } = useTranslation();
  return (
    <McDockGroup>
      <DeviceNotes page />
      <RadioCategory {...props} />
      <Part title={t('workspace.meshcore.settings.tx_power')} readOnly={props.readOnly}><TxPowerCategory {...props} /></Part>
    </McDockGroup>
  );
}

/** What a page with parts on both sides shows this viewer, and each side's write grant. */
function useSides(sourceId: string) {
  const { t } = useTranslation();
  const { hasPermission } = useAuth();
  const d = useMcDevice();
  return {
    isCompanion: d.isCompanion,
    onRadio: d.isCompanion && d.canReadConfig,
    inMeshMonitor: hasPermission('settings', 'read', { sourceId }),
    radioOff: !d.canWriteConfig,
    settingsOff: !d.canWriteSettings,
    radio: t('workspace.settings.on_radio'),
    meshmonitor: t('workspace.settings.in_meshmonitor'),
  };
}

export function RoutingRegionsCategory(props: CategoryProps) {
  const { t } = useTranslation();
  const s = useSides(props.sourceId);
  return (
    <McDockGroup>
      {s.onRadio && (
        <>
          <DeviceNotes page />
          <Part title={t('workspace.meshcore.settings.path_scope')} where={s.radio} readOnly={s.radioOff}><PathScopeCategory {...props} readOnly={s.radioOff} /></Part>
        </>
      )}
      {s.inMeshMonitor && s.isCompanion && (
        <Part title={t('workspace.meshcore.settings.regions')} where={s.meshmonitor} readOnly={s.settingsOff}><RegionsCategory {...props} readOnly={s.settingsOff} /></Part>
      )}
      {s.inMeshMonitor && (
        <Part title={t('workspace.meshcore.settings.required_repeaters')} where={s.meshmonitor} readOnly={s.settingsOff}><RequiredRepeatersCategory {...props} readOnly={s.settingsOff} /></Part>
      )}
    </McDockGroup>
  );
}

export function ReactionsNamesCategory(props: CategoryProps) {
  const { t } = useTranslation();
  const s = useSides(props.sourceId);
  return (
    <McDockGroup>
      {s.onRadio && <DeviceNotes page />}
      {s.inMeshMonitor && (
        <Part title={t('workspace.meshcore.settings.reactions')} where={s.meshmonitor} readOnly={s.settingsOff}><ReactionsCategory {...props} readOnly={s.settingsOff} /></Part>
      )}
      {s.onRadio && (
        <Part title={t('workspace.meshcore.settings.sender_names')} where={s.radio} readOnly={s.radioOff}><SenderNamesCategory {...props} readOnly={s.radioOff} /></Part>
      )}
    </McDockGroup>
  );
}
