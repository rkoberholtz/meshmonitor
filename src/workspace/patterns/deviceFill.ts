/**
 * A square filled with a device colour (`var(--device-N)`), with the text
 * colour that reads on it in every theme. Use it wherever text sits on one.
 * No colour given: the square keeps what its own class draws.
 */
export const deviceFill = (colorToken: string | undefined) =>
  colorToken ? { background: colorToken, color: colorToken.replace('--device-', '--on-device-') } : undefined;
