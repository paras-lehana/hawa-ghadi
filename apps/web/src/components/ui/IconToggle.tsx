/** An icon button that is pressed or not; its visually hidden label is its name. */
import type { ReactElement } from 'react';
import { Icon, type IconName } from './Icon';

export interface IconToggleProps {
  readonly label: string;
  readonly icon: IconName;
  readonly pressed: boolean;
  readonly onToggle: () => void;
}

export function IconToggle({ label, icon, pressed, onToggle }: IconToggleProps): ReactElement {
  return (
    <button
      type="button"
      className="icon-button"
      aria-pressed={pressed}
      title={label}
      onClick={onToggle}
    >
      <Icon name={icon} />
      <span className="visually-hidden">{label}</span>
    </button>
  );
}
