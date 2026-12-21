/**
 * The shared Workspace button (#6365 consistency pass). One stylesheet,
 * Button.module.css, gives every button its look; `buttonClass` (its own
 * module) styles a link or a page's own element the same way.
 */
import type { ButtonHTMLAttributes } from 'react';
import { buttonClass, type ButtonKind, type ButtonSize } from './buttonClass';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> {
  kind?: ButtonKind;
  size?: ButtonSize;
  type?: 'button' | 'submit';
}

export function Button({ kind, size, className, type = 'button', ...rest }: ButtonProps) {
  const cls = className ? `${buttonClass(kind, size)} ${className}` : buttonClass(kind, size);
  return type === 'submit' ? <button type="submit" className={cls} {...rest} /> : <button type="button" className={cls} {...rest} />;
}
