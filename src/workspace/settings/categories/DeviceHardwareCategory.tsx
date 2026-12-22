/**
 * Buttons and alerts: the hardware half of today's Device Configuration
 * section (DeviceConfigSection): the clock's timezone, the buzzer, the user
 * button's double tap and triple click, the LED heartbeat, and the GPIO pins
 * under Advanced, with every pin in use below them. Role and broadcasts holds
 * the rest; edits on either page queue as the one `device` section.
 */
import { BUZZER_MODE_OPTIONS, TIMEZONE_PRESETS } from '../../../components/configuration/constants';
import StateView from '../../patterns/StateView';
import AdvancedCard from '../kit/AdvancedCard';
import SettingGroup from '../kit/SettingGroup';
import type { CategoryProps } from '../categories';
import PinsInUseCard from '../PinsInUseCard';
import { named, useRows } from './rows';

export default function DeviceHardwareCategory({ sourceId, target }: CategoryProps) {
  const r = useRows('device', 'hardware');
  if (!r) return <StateView kind="loading" />;
  const { s, t } = r;
  const tzOptions = [
    { value: '', label: t('device_config.timezone_not_set') },
    ...TIMEZONE_PRESETS.map((tz) => ({ value: tz.value, label: `${tz.label} (${tz.region})` })),
    ...(s.tzdef && !TIMEZONE_PRESETS.some((tz) => tz.value === s.tzdef) ? [{ value: s.tzdef, label: `${s.tzdef} · ${t('device_config.custom_timezone')}` }] : []),
  ];
  const advanced = [
    r.number('buttonGpio', 'device_config.button_gpio', { min: 0, max: 255 }),
    r.number('buzzerGpio', 'device_config.buzzer_gpio', { min: 0, max: 255 }),
  ];

  return (
    <>
      <SettingGroup>
        {r.select('tzdef', 'device_config.timezone', tzOptions)}
        {r.text('tzdef', 'device_config.custom_timezone', { id: 'tzdefCustom', mono: true })}
        {r.select('buzzerMode', 'device_config.buzzer_mode', named(BUZZER_MODE_OPTIONS))}
        {r.toggle('doubleTapAsButtonPress', 'device_config.double_tap_as_button')}
        {r.toggle('disableTripleClick', 'workspace.settings.device.triple_click', { inverted: true })}
        {r.toggle('ledHeartbeatDisabled', 'workspace.settings.device.led_heartbeat', { inverted: true })}
      </SettingGroup>
      <AdvancedCard count={advanced.length}>{advanced}</AdvancedCard>
      {target.kind === 'local' && <PinsInUseCard state={s} base={`/source/${encodeURIComponent(sourceId)}/settings`} />}
    </>
  );
}
