import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import { Expand, Settings } from "../Icon/icons.ts";
import styles from "./AgentPicker.module.css";

export interface AgentMarkProps extends Omit<ComponentProps<"span">, "children"> {
  /** the agent's name, for the letters that stand in when there is no mark */
  name: string;
  /** the maker's mark, as supplied and in its own colours. The app provides it */
  mark?: ReactNode;
  size?: "default" | "sm";
  /** at work: an outline around the square turns and breathes. The word is always beside it */
  working?: boolean;
  /**
   * whose agent it is, as their picture on its corner: in a shared session, and wherever
   * someone has more than one. The words beside it say whose too
   */
  owner?: { name: string; presence?: AvatarProps["presence"] };
}

/**
 * The agent's square: its maker's mark on a `background` tile with a hairline, or two letters
 * where there is no mark. It is decoration: the agent's name is always written beside it.
 */
export function AgentMark({
  name,
  mark,
  size = "default",
  working = false,
  owner,
  className,
  ...props
}: AgentMarkProps) {
  const square = (
    <span
      data-slot="agent-mark"
      data-size={size}
      aria-hidden
      className={cn(styles.mark, className)}
      {...props}
    >
      {mark ?? name.slice(0, 2)}
    </span>
  );
  // the square clips its mark, so the outline and the owner are on a frame around it
  return working || owner ? (
    <span
      aria-hidden
      data-slot="agent-frame"
      className={cn(styles.frame, working && styles.working)}
    >
      {square}
      {owner && (
        <Avatar
          name={owner.name}
          size="sm"
          decorative
          className={cn(styles.owner)}
          {...(owner.presence === undefined ? {} : { presence: owner.presence })}
        />
      )}
    </span>
  ) : (
    square
  );
}

export interface StackedAgent {
  /** "Claude", "Design review" */
  name: string;
  mark?: ReactNode;
  owner: { name: string; presence?: AvatarProps["presence"] };
}

export interface AgentStackProps {
  agents: readonly StackedAgent[];
  /** how many are drawn before the rest become "+N" */
  max?: number;
}

const named = (agent: StackedAgent) => `${agent.name}, belongs to ${agent.owner.name}`;

/** The agents in a shared session, after the people: a square each, with its owner on the corner. */
export function AgentStack({ agents, max = 3 }: AgentStackProps) {
  const rest = agents.slice(max);
  return (
    <ul data-slot="agent-stack" aria-label="Agents in this session" className={styles.stack}>
      {agents.slice(0, max).map((agent) => (
        <li key={named(agent)}>
          <span
            role="img"
            aria-label={named(agent)}
            title={named(agent)}
            className={styles.stacked}
          >
            <AgentMark
              name={agent.name}
              owner={agent.owner}
              {...(agent.mark === undefined ? {} : { mark: agent.mark })}
            />
          </span>
        </li>
      ))}
      {rest.length > 0 && (
        <li>
          <span role="img" aria-label={`and ${rest.map(named).join("; ")}`} className={styles.rest}>
            +{rest.length}
          </span>
        </li>
      )}
    </ul>
  );
}

export interface AgentOption {
  id: string;
  /** in full: "Claude", "Codex" */
  name: string;
  mark?: ReactNode;
  /** the state of its account: "Claude Max", "key ending 4Qx7" */
  account?: string;
  /** why it cannot be chosen: "Not signed in", "Not installed". The row stays readable */
  unavailable?: string;
}

export interface ModelOption {
  id: string;
  name: string;
}

export interface AgentPickerProps {
  /** the adapters installed on the runner */
  agents: readonly AgentOption[];
  agent: string;
  onAgentChange?: (id: string) => void;
  /** what the current agent offers this account. It comes from the agent: never hard-code it */
  models: readonly ModelOption[];
  model: string;
  onModelChange?: (id: string) => void;
  onManageAccounts?: () => void;
  /** the runner, for the heading over the agents: "Sam’s MacBook" */
  runner?: string;
  /** for people who are not the owner: they see what is running and cannot change it */
  locked?: boolean;
  className?: string;
}

/**
 * Chooses the model, and the agent, that answer the next prompt. The trigger is a pill in the
 * composer bar: the agent's square, its name, the model, a chevron. One menu holds the agent's
 * models, then the agents on the runner with the state of each account, then "Manage
 * accounts…". The choice applies to the next prompt, not the running turn, and the menu says so.
 */
export function AgentPicker({
  agents,
  agent,
  onAgentChange,
  models,
  model,
  onModelChange,
  onManageAccounts,
  runner,
  locked = false,
  className,
}: AgentPickerProps) {
  const currentAgent = agents.find((option) => option.id === agent);
  const currentModel = models.find((option) => option.id === model);
  const pill = (
    <>
      {currentAgent && (
        <AgentMark
          name={currentAgent.name}
          size="sm"
          {...(currentAgent.mark === undefined ? {} : { mark: currentAgent.mark })}
        />
      )}
      {currentAgent?.name}
      {currentModel && <span className={styles.model}>{currentModel.name}</span>}
    </>
  );

  if (locked) {
    return (
      <span data-slot="agent-picker" data-locked className={cn(styles.pill, className)}>
        {pill}
      </span>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-slot="agent-picker"
        className={cn(styles.pill, styles.trigger, className)}
      >
        {pill}
        <span className={styles.chevron}>
          <Icon icon={Expand} size={14} />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className={styles.menu}>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Model, for the next prompt</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={model}
            onValueChange={(value: string) => onModelChange?.(value)}
          >
            {models.map((option) => (
              <DropdownMenuRadioItem key={option.id} value={option.id}>
                {option.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {runner === undefined ? "Agents" : `Agents on ${runner}`}
          </DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={agent}
            onValueChange={(value: string) => onAgentChange?.(value)}
          >
            {agents.map((option) => (
              <DropdownMenuRadioItem
                key={option.id}
                value={option.id}
                disabled={option.unavailable !== undefined}
                className={styles.agent}
              >
                <AgentMark
                  name={option.name}
                  size="sm"
                  {...(option.mark === undefined ? {} : { mark: option.mark })}
                />
                {option.name}
                <DropdownMenuShortcut className={styles.account}>
                  {option.unavailable ?? option.account}
                </DropdownMenuShortcut>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {onManageAccounts && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onManageAccounts}>
              <Icon icon={Settings} />
              Manage accounts…
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
