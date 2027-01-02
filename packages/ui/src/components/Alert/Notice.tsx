import type { ComponentProps } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import type { IconComponent } from "../Icon/icons.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "./Alert.tsx";
import styles from "./Alert.module.css";

/** What a notice says, and what can be done about it. */
export interface NoticeWords<Action extends string = string> {
  icon?: IconComponent;
  /** in place of an icon, for something that has a state. Left out as well, it is under way */
  dot?: StatusDotState;
  variant?: ComponentProps<typeof Alert>["variant"];
  /** good news: the icon alone is green */
  good?: boolean;
  title: string;
  detail: string;
  /** two at most, the one to choose last. Each is an id and its button's words */
  actions?: readonly (readonly [Action, string])[];
}

export interface NoticeProps<Action extends string> {
  words: NoticeWords<Action>;
  onAction?: ((action: Action) => void) | undefined;
}

/**
 * One state of something, as an `Alert` with its actions at the right: what happened, what is
 * safe, and what can be done. A component with many such states gives each its words, and this
 * draws them all the same way.
 */
export function Notice<Action extends string>({ words, onAction }: NoticeProps<Action>) {
  const { icon, dot = "working", variant, good = false, title, detail, actions = [] } = words;
  return (
    <Alert role="status" {...(variant === undefined ? {} : { variant })}>
      {icon ? (
        <Icon icon={icon} className={cn(good && styles.good)} />
      ) : (
        <StatusDot state={dot} className={cn(styles.dot)} />
      )}
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{detail}</AlertDescription>
      {actions.length > 0 && (
        <AlertAction beside>
          {actions.map(([action, label]) => (
            <Button key={action} variant="outline" size="sm" onClick={() => onAction?.(action)}>
              {label}
            </Button>
          ))}
        </AlertAction>
      )}
    </Alert>
  );
}
