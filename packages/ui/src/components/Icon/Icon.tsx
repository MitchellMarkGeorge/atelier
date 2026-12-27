import type { IconComponent } from "./icons.ts";

export interface IconProps {
  icon: IconComponent;
  /** in pixels. Inside a button or a badge leave it out: they size their icons themselves */
  size?: 12 | 14 | 16;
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
