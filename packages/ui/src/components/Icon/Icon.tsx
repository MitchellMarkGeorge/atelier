import { isValidElement, type ReactElement, type ReactNode } from "react";
import type { IconComponent } from "./icons.ts";

/** The three sizes icons are drawn at: 16px beside 13px text, 14px in small controls, 12px in a badge. */
export type IconSize = 12 | 14 | 16;

export interface IconProps {
  icon: IconComponent;
  size?: IconSize;
  className?: string;
}

/**
 * One of the icons from `icons.ts`, at the design system's 1.75 stroke. It is decoration: the
 * control it sits in carries the name.
 */
export function Icon({ icon: Glyph, size = 16, className }: IconProps) {
  return (
    <Glyph size={size} strokeWidth={1.75} aria-hidden focusable={false} className={className} />
  );
}

/** What a component's `icon` prop takes: an icon from `icons.ts`, or an element drawn as it is. */
export type IconSource = IconComponent | ReactElement;

export function renderIcon(icon: IconSource | undefined, size: IconSize): ReactNode {
  if (icon === undefined) return null;
  if (isValidElement(icon)) return icon;
  return <Icon icon={icon} size={size} />;
}
