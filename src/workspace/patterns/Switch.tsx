/**
 * The shared Workspace switch (#6365 consistency pass): a checkbox with the
 * switch role, styled by Switch.module.css. On always means the feature works.
 */
import type { InputHTMLAttributes } from 'react';
import styles from './Switch.module.css';

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'role' | 'onChange' | 'checked'> {
  checked: boolean;
  onChange(next: boolean): void;
}

export function Switch({ checked, onChange, className, ...rest }: SwitchProps) {
  return (
    <input
      {...rest}
      type="checkbox"
      role="switch"
      className={className ? `${styles.switch} ${className}` : styles.switch}
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}
