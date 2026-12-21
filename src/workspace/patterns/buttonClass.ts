/** The shared button's classes (Button.module.css), for a link or a page's own element. */
import styles from './Button.module.css';

export type ButtonKind = 'secondary' | 'primary' | 'danger' | 'dangerSolid' | 'plain';
export type ButtonSize = 'medium' | 'small';

export function buttonClass(kind: ButtonKind = 'secondary', size: ButtonSize = 'medium'): string {
  return [styles.button, kind === 'secondary' ? '' : styles[kind], size === 'small' ? styles.small : '']
    .filter(Boolean)
    .join(' ');
}
