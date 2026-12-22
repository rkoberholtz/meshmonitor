/**
 * Role and broadcasts: the part of today's Device Configuration section
 * (DeviceConfigSection) that shapes what the node does on the mesh: its role
 * (choosing ROUTER asks first with today's words), how it rebroadcasts (a mode
 * other than ALL carries today's warning) and how often it sends NodeInfo
 * (3600 s or more; 0 = firmware default). Buttons and alerts holds the rest of
 * the section; edits on either page queue as the one `device` section.
 */
import { useState } from 'react';
import { REBROADCAST_MODE_OPTIONS, ROLE_OPTIONS } from '../../../components/configuration/constants';
import ConfirmSheet from '../../patterns/ConfirmSheet';
import StateView from '../../patterns/StateView';
import SettingGroup from '../kit/SettingGroup';
import type { CategoryProps } from '../categories';
import { named, useRows } from './rows';
import { Warn } from './RowParts';
import styles from './SettingsPages.module.css';

const ROUTER = 2;

export default function DeviceCategory(_props: CategoryProps) {
  const r = useRows('device', 'device');
  const [routerConfirm, setRouterConfirm] = useState(false);
  if (!r) return <StateView kind="loading" />;
  const { s, t } = r;
  const role = ROLE_OPTIONS.find((o) => o.value === s.role);
  const [routerTitle, ...routerBody] = t('device_config.router_warning').split('\n\n');

  return (
    <>
      <SettingGroup>
        {r.select('role', 'device_config.device_role', ROLE_OPTIONS.map((o) => ({ value: o.value, label: o.name })), {
          onChange: (v) => (v === ROUTER ? setRouterConfirm(true) : s.setRole(v)),
          extra: (
            <>
              {' '}
              <a className={styles.link} href="https://meshtastic.org/docs/configuration/radio/device/#roles" target="_blank" rel="noopener noreferrer">
                {t('common.more_info')}
              </a>
              {role && <Warn tone="note">{`${role.shortDesc} ${role.description}`}</Warn>}
            </>
          ),
        })}
        {r.number('nodeInfoBroadcastSecs', 'device_config.node_info_broadcast', {
          min: 3600,
          max: 4294967295,
          alsoValid: [0],
          zeroHint: t('zero_hint.node_info_broadcast'),
        })}
        {r.select('rebroadcastMode', 'device_config.rebroadcast_mode', named(REBROADCAST_MODE_OPTIONS), {
          extra:
            s.rebroadcastMode !== 0 && (
              <Warn>
                {t(
                  'device_config.rebroadcast_warning',
                  "This mode may prevent the Channel Database from decrypting packets from distant nodes, as encrypted packets won't be forwarded to MeshMonitor for analysis.",
                )}
              </Warn>
            ),
        })}
      </SettingGroup>
      <ConfirmSheet
        open={routerConfirm}
        title={routerTitle}
        body={routerBody.join('\n\n')}
        confirmLabel={t('common.ok')}
        onConfirm={() => {
          s.setRole(ROUTER);
          setRouterConfirm(false);
        }}
        onCancel={() => setRouterConfirm(false)}
      />
    </>
  );
}
