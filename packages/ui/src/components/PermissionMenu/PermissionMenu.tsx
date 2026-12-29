import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  AskAgent,
  Expand,
  Plan,
  Trust,
  TrustEdit,
  TrustRun,
  Waiting,
  type IconComponent,
} from "../Icon/icons.ts";
import styles from "./PermissionMenu.module.css";

/** How much the agent may do before it asks, from the least to the most, and then planning. */
export type PermissionMode = "ask" | "edits" | "commands" | "plan";

const MODE: Record<PermissionMode, { icon: IconComponent; label: string; about: string }> = {
  ask: {
    icon: Waiting,
    label: "Ask every time",
    about: "Before each edit and each command",
  },
  edits: { icon: TrustEdit, label: "Allow edits", about: "Commands still ask" },
  commands: {
    icon: TrustRun,
    label: "Allow edits and commands",
    about: "Only risky actions ask",
  },
  plan: { icon: Plan, label: "Plan first", about: "Reads and proposes, and changes nothing" },
};

export interface PermissionMenuProps {
  mode: PermissionMode;
  onModeChange?: (mode: PermissionMode) => void;
  /** the modes this agent has. All of them, unless it says otherwise */
  modes?: readonly PermissionMode[];
  /** a session is under way: when the change begins to count */
  running?: boolean;
}

/**
 * How much the agent may do without asking, at the left of the row under the message box. Each
 * choice is explained in the menu, and so is what no choice allows: pushing, deleting and
 * databases always ask. Only the owner has it.
 */
export function PermissionMenu({
  mode,
  onModeChange,
  modes = ["ask", "edits", "commands", "plan"],
  running = false,
}: PermissionMenuProps) {
  const current = MODE[mode];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className={styles.trigger} />}>
        <Icon icon={current.icon} />
        <span className={styles.srOnly}>What the agent may do: </span>
        {current.label}
        <Icon icon={Expand} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className={cn(styles.menu)}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>How much the agent may do</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={mode}
            onValueChange={(next: PermissionMode) => onModeChange?.(next)}
          >
            {modes.map((item) => (
              <DropdownMenuRadioItem key={item} value={item} className={cn(styles.item)}>
                <Icon icon={MODE[item].icon} />
                <span className={styles.words}>
                  <span>{MODE[item].label}</span>
                  <span className={styles.about}>{MODE[item].about}</span>
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <p className={styles.note}>
          <Icon icon={Trust} size={14} />
          Pushing, deleting and databases always ask.
        </p>
        {running && (
          <p className={styles.note}>
            <Icon icon={AskAgent} size={14} />
            Applies from the agent’s next action.
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
