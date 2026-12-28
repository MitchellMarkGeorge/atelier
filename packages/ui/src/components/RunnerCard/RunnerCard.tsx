import { useId, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Button } from "../Button/index.ts";
import { Card, CardAction, CardContent, CardFooter, CardHeader } from "../Card/index.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../Dialog/index.ts";
import { Icon } from "../Icon/index.ts";
import { Desktop, ThisComputer } from "../Icon/icons.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import styles from "./RunnerCard.module.css";

export type RunnerState =
  | { kind: "online" }
  /** sessions are at work on it */
  | { kind: "busy"; sessions: number }
  /** `since`: "14:02". `queued`: prompts that wait for it */
  | { kind: "offline"; since: string; queued?: number }
  /** the person took its access away */
  | { kind: "revoked"; when: string };

export interface RunnerCardProps {
  /** the computer: "Sam’s MacBook" */
  name: string;
  /** the one the person is at */
  thisOne?: boolean;
  state: RunnerState;
  agents: readonly { name: string; mark?: ReactNode; installed: boolean }[];
  /** the projects it has: "acme/storefront" */
  repositories: readonly string[];
  /** the runner's own version: "0.9.2" */
  version: string;
  /** a newer version is there: "0.9.3" */
  update?: string;
  /** the update is under way */
  updating?: boolean;
  onUpdate?: () => void;
  onPauseAll?: () => void;
  /** asks first: `DisconnectRunner`. Left out where there is nothing to disconnect it from */
  onDisconnect?: () => void;
  /** says how to bring it back, or how to connect it again */
  onHelp?: () => void;
  onRemove?: () => void;
}

const sessionCount = (count: number) => `${count} ${count === 1 ? "session" : "sessions"}`;

function stateOf(state: RunnerState): { dot: StatusDotState; word: string } {
  switch (state.kind) {
    case "online":
      return { dot: "done", word: "Online" };
    case "busy":
      return { dot: "working", word: "Working" };
    case "offline":
      return { dot: "idle", word: `Offline since ${state.since}` };
    default:
      return { dot: "failed", word: "Disconnected" };
  }
}

/** What still works, which is what someone wants to know first. */
function meaning(state: RunnerState): string | undefined {
  if (state.kind === "revoked") {
    return `You disconnected it ${state.when}. Its sessions can still be read. Connect it again to go on with them.`;
  }
  if (state.kind !== "offline") return undefined;
  const queued = state.queued ?? 0;
  if (queued === 0) return "Its sessions can be read. A prompt you write waits until it is back.";
  return `Its sessions can be read. ${queued} ${queued === 1 ? "prompt is" : "prompts are"} waiting and will run when it is back.`;
}

/**
 * A computer that does the work: its state, what is running on it and what it can run. Code
 * and keys stay on it, so when it is away the card says what still works instead.
 */
export function RunnerCard({
  name,
  thisOne = false,
  state,
  agents,
  repositories,
  version,
  update,
  updating = false,
  onUpdate,
  onPauseAll,
  onDisconnect,
  onHelp,
  onRemove,
}: RunnerCardProps) {
  const id = useId();
  const { dot, word } = stateOf(state);
  const here = state.kind === "online" || state.kind === "busy";
  const installed = agents.filter((agent) => agent.installed);
  const missing = agents.filter((agent) => !agent.installed);
  const hasActions = state.kind !== "online" || update !== undefined || onDisconnect !== undefined;
  return (
    <Card role="group" aria-labelledby={id} data-slot="runner-card">
      <CardHeader>
        <h3 id={id} className={styles.name}>
          <Icon icon={thisOne ? ThisComputer : Desktop} />
          {name}
          {thisOne && <span className={styles.quiet}>This computer</span>}
        </h3>
        <CardAction>
          <span role="status" className={styles.state}>
            <StatusDot state={dot} />
            {word}
          </span>
        </CardAction>
      </CardHeader>
      <CardContent>
        {here ? (
          <dl className={styles.facts}>
            <dt>Running</dt>
            <dd>{state.kind === "busy" ? sessionCount(state.sessions) : "Nothing now"}</dd>
            <dt>Agents</dt>
            <dd className={styles.agents}>
              {installed.map((agent) => (
                <span key={agent.name} className={styles.agent}>
                  <AgentMark
                    name={agent.name}
                    {...(agent.mark === undefined ? {} : { mark: agent.mark })}
                  />
                  {agent.name}
                </span>
              ))}
              {missing.length > 0 && (
                <span className={styles.quiet}>
                  {missing.map((agent) => agent.name).join(" and ")} not installed
                </span>
              )}
            </dd>
            <dt>Projects</dt>
            <dd>{repositories.length === 0 ? "None yet" : repositories.join(", ")}</dd>
            <dt>Version</dt>
            <dd>
              {version}
              <span className={styles.quiet}>
                {" · "}
                {update === undefined ? "up to date" : `${update} is ready`}
              </span>
            </dd>
          </dl>
        ) : (
          <p className={styles.meaning}>{meaning(state)}</p>
        )}
      </CardContent>
      {hasActions && (
        <CardFooter className={cn(styles.foot)}>
          {here && update !== undefined && (
            <Button size="sm" busy={updating} onClick={onUpdate}>
              {updating ? "Updating" : `Update to ${update}`}
            </Button>
          )}
          {state.kind === "busy" && (
            <Button variant="outline" size="sm" onClick={onPauseAll}>
              Pause all sessions
            </Button>
          )}
          {state.kind === "offline" && (
            <Button variant="outline" size="sm" onClick={onHelp}>
              How to reconnect
            </Button>
          )}
          {state.kind === "revoked" ? (
            <>
              <Button variant="outline" size="sm" onClick={onHelp}>
                Connect again
              </Button>
              <Button variant="ghost" size="sm" onClick={onRemove}>
                Remove from the list
              </Button>
            </>
          ) : (
            onDisconnect && (
              <Button variant="ghost" size="sm" onClick={onDisconnect}>
                Disconnect
              </Button>
            )
          )}
        </CardFooter>
      )}
    </Card>
  );
}

export interface DisconnectRunnerProps {
  open: boolean;
  /** the computer */
  name: string;
  /** the titles of the sessions that will stop */
  sessions: readonly string[];
  onDisconnect?: () => void;
  onCancel?: () => void;
}

/** Taking a computer's access away. It names the sessions that stop. */
export function DisconnectRunner({
  open,
  name,
  sessions,
  onDisconnect,
  onCancel,
}: DisconnectRunnerProps) {
  const list = useId();
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Disconnect {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Its files stay where they are, and its sessions can still be read. Nothing new runs on
            it until you connect it again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {sessions.length > 0 && (
          <div className={styles.stops}>
            <span id={list} className={styles.quiet}>
              {sessionCount(sessions.length)} will stop
            </span>
            <ul aria-labelledby={list} className={styles.sessions}>
              {sessions.map((session) => (
                <li key={session}>{session}</li>
              ))}
            </ul>
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel variant="ghost" onClick={onCancel}>
            Keep it connected
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onDisconnect}>
            Disconnect
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
