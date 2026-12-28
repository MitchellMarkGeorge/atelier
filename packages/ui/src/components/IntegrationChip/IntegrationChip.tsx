import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Popover, PopoverContent, PopoverTrigger } from "../Popover/index.ts";
import styles from "./IntegrationChip.module.css";

export type IntegrationService = "linear" | "figma" | "slack" | "github" | "mcp";

const SERVICE: Record<IntegrationService, { name: string; glyph: string }> = {
  linear: { name: "Linear", glyph: "Li" },
  figma: { name: "Figma", glyph: "Fi" },
  slack: { name: "Slack", glyph: "Sl" },
  github: { name: "GitHub", glyph: "GH" },
  mcp: { name: "MCP server", glyph: "M" },
};

export interface IntegrationChipProps {
  service: IntegrationService;
  /** a server's own logo, or a service's official mark, in place of the two letters */
  mark?: ReactNode;
  /** "SHOP-482", "#212" */
  identifier?: string;
  /** a short title. Not connected or in trouble, it says what to do: "Connect Figma", "Sign in again" */
  label: string;
  /** at the right: "In review" */
  state?: string;
  status?: "linked" | "not-connected" | "syncing" | "error";
  /** what opens on a press: its title, status and first lines, and "Open in Linear" */
  children?: ReactNode;
  /** in place of what opens: connects, or signs in again */
  onPress?: () => void;
  className?: string;
}

/**
 * Something outside Atelier that the session uses. Pressing it opens a few lines about it and
 * never leaves the app at once. Its name is the service, the identifier and the label.
 */
export function IntegrationChip({
  service,
  mark,
  identifier,
  label,
  state,
  status = "linked",
  children,
  onPress,
  className,
}: IntegrationChipProps) {
  const { name, glyph } = SERVICE[service];
  const chip = {
    "data-slot": "integration-chip",
    "data-status": status,
    className: cn(styles.chip, className),
  };
  const inside = (
    <>
      <span className={styles.srOnly}>{name}, </span>
      <span
        aria-hidden
        className={styles.glyph}
        data-glyph={mark === undefined ? glyph : undefined}
      >
        {mark}
      </span>
      {identifier !== undefined && <span className={styles.identifier}>{identifier}</span>}
      <span className={styles.label}>{label}</span>
      {status === "syncing" && <span className={styles.state}>Syncing</span>}
      {state !== undefined && <span className={styles.state}>{state}</span>}
    </>
  );
  if (children === undefined) {
    return onPress ? (
      <button type="button" {...chip} onClick={onPress}>
        {inside}
      </button>
    ) : (
      <span {...chip}>{inside}</span>
    );
  }
  return (
    <Popover>
      <PopoverTrigger {...chip}>{inside}</PopoverTrigger>
      <PopoverContent aria-label={`${name}, ${identifier ?? label}`}>{children}</PopoverContent>
    </Popover>
  );
}
