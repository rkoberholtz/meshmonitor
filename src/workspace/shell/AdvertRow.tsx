/**
 * A MeshCore device's own sends, under its name wherever the device is named:
 * the main menu, the device sidebar and the phone Home. No page draws its own.
 *
 * - Advert (nearby, zero-hop): `POST /meshcore/advert {mode: zero_hop}`; it does not ask.
 * - Flood advert: asks first in a ConfirmSheet, then `{mode: flood}`; Enter does not confirm (Ruling BH).
 * - Connect in their place while the device is disconnected. Disconnect is in
 *   the Connection card, which the status line above opens.
 *
 * One request per press, and no press while one is on its way; nothing here
 * retries or arms a timer. Receive-only turns both off with today's reason.
 * Shown to a signed-in user with connection:write (#6524), as the routes ask.
 */
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { UiIcon } from '../../components/icons';
import { useToast } from '../../components/ToastContainer';
import { useAuth } from '../../contexts/AuthContext';
import { useTxStatus } from '../../hooks/useTxStatus';
import { appBasename } from '../../init';
import api, { ApiError } from '../../services/api';
import type { MeshCoreAdvertMode } from '../../types/meshcoreAdvert';
import { connectSourceAndWait, useConnectInFlight } from '../devices/useSourceForm';
import ConfirmSheet from '../patterns/ConfirmSheet';
import RowMenu from '../patterns/RowMenu';
import type { WorkspaceSource } from './useWorkspaceSources';
import styles from './AdvertRow.module.css';

interface AdvertRowProps {
  source: WorkspaceSource;
  /** `slim`: one button that opens both, for the narrow menu. `phone`: 44 px buttons. */
  variant?: 'row' | 'slim' | 'phone';
}

export default function AdvertRow({ source, variant = 'row' }: AdvertRowProps) {
  const { authStatus, hasPermission } = useAuth();
  const canControl = authStatus?.authenticated === true && hasPermission('connection', 'write', { sourceId: source.id });
  if (source.type !== 'meshcore' || source.status === 'disabled' || !canControl) return null;
  return <Controls key={source.id} source={source} variant={variant} />;
}

function Controls({ source, variant }: Required<AdvertRowProps>) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const { isTxDisabled: receiveOnly } = useTxStatus({ baseUrl: appBasename, sourceId: source.id });
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const connecting = useConnectInFlight(source.id);
  const connectAbort = useRef<AbortController | null>(null);
  useEffect(() => () => connectAbort.current?.abort(), []);

  const send = async (mode: MeshCoreAdvertMode) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    try {
      await api.post(`/api/sources/${encodeURIComponent(source.id)}/meshcore/advert`, { mode });
      showToast(t(mode === 'flood' ? 'workspace.meshcore.flood_sent' : 'workspace.meshcore.advert_sent', { name: source.name }), 'success');
    } catch (error) {
      showToast(error instanceof ApiError && error.message ? error.message : t('workspace.meshcore.advert_failed'), 'error');
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };
  const connect = () => {
    const ctl = new AbortController();
    connectAbort.current = ctl;
    void connectSourceAndWait(queryClient, source.id, ctl.signal);
  };

  if (source.status !== 'connected') {
    const busy = connecting || source.status === 'connecting';
    return (
      <div className={styles.row} data-variant={variant}>
        <button type="button" className={styles.button} disabled={busy} onClick={connect}>
          <span>{busy ? t('meshcore.connecting', 'Connecting…') : t('meshcore.connect', 'Connect')}</span>
        </button>
      </div>
    );
  }

  const off = sending || receiveOnly;
  const reason = receiveOnly ? t('meshcore.receive_only.control_tooltip') : undefined;
  const nearbyLine = t('workspace.meshcore.sends_nearby');
  const floodLine = t('workspace.meshcore.sends_flood');
  const nearby = () => void send('zero_hop');
  const askFlood = () => setConfirm(true);
  return (
    <div className={styles.row} data-variant={variant}>
      {variant === 'slim' ? (
        <RowMenu
          label={t('workspace.meshcore.advert')}
          triggerClassName={styles.button}
          trigger={
            <>
              <UiIcon name="radioSignal" size={18} />
              <span>{t('workspace.meshcore.advert')}</span>
            </>
          }
          items={[
            { key: 'nearby', label: t('meshcore.advert.zero_hop_button'), detail: reason ?? nearbyLine, icon: 'radioSignal', disabled: off, onSelect: nearby },
            { key: 'flood', label: t('meshcore.advert.flood_button'), detail: reason ?? floodLine, icon: 'radioSignal', disabled: off, onSelect: askFlood },
          ]}
        />
      ) : (
        <>
          <button type="button" className={styles.button} disabled={off} aria-label={t('meshcore.advert.zero_hop_button')} title={reason ?? nearbyLine} onClick={nearby}>
            <UiIcon name="radioSignal" size={16} />
            <span>{t('workspace.meshcore.advert')}</span>
          </button>
          <button type="button" className={styles.button} disabled={off} title={reason ?? floodLine} onClick={askFlood}>
            <span>{t('meshcore.advert.flood_button')}</span>
          </button>
        </>
      )}
      <ConfirmSheet
        open={confirm}
        title={t('meshcore.advert.flood_confirm_title', 'Send a flood advert?')}
        body={t('meshcore.advert.flood_confirm')}
        confirmLabel={t('meshcore.advert.flood_confirm_button', 'Send flood advert')}
        submitOnEnter={false}
        onConfirm={() => {
          setConfirm(false);
          void send('flood');
        }}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}
