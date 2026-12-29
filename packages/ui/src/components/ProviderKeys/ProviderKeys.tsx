import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button, IconButton } from "../Button/index.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFacts,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../Dialog/index.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../DropdownMenu/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Account,
  Key,
  Link,
  More,
  Offline,
  Organization,
  Paused,
  Problem,
  Reveal,
  TerminalView,
} from "../Icon/icons.ts";
import {
  AgentConnection,
  ApiKeyForm,
  SetupCard,
  SetupRow,
  SignInMethods,
  type AgentConnectionProps,
  type ApiKeyFormProps,
  type SetupRowProps,
  type SignInMethodsProps,
} from "../YourAgents/index.ts";
import styles from "./ProviderKeys.module.css";

/** The names an agent's account is spoken of by. Its adapter gives them. */
export interface AccountAgent {
  /** the agent: "Claude" */
  name: string;
  /** the installed program, whose sign-in it is: "Claude Code" */
  program: string;
  /** who makes it, and whose page opens: "Anthropic" */
  maker: string;
  /** what signs in from a terminal */
  signInCommand: string;
}

/** What the agent, or the test of a key, last said. `who` is left out when it is not reported. */
export type AgentAccountState =
  | { kind: "signed-in"; who?: string; plan: string }
  | { kind: "signed-out" }
  /** the maker's page is open in the browser */
  | { kind: "signing-in" }
  | { kind: "ends-soon"; who?: string; plan: string; when: string }
  /** the sign-in has ended. `consequence`: "2 sessions are paused until you sign in again." */
  | { kind: "ended"; who?: string; plan: string; when: string; consequence?: string }
  /** `says`: the limit in the agent's own words, "Claude Code says it resets at 14:00" */
  | { kind: "limit"; who?: string; plan: string; says: string }
  /** this computer is offline, so nobody knows */
  | { kind: "not-checked"; who?: string; plan: string }
  /** a key set on this computer pays, and not the plan */
  | { kind: "overridden"; variable: string; plan: string }
  | { kind: "key"; ends: string }
  | { kind: "key-checking"; ends: string }
  /** `says`: why, in the provider's words, and when */
  | { kind: "key-rejected"; ends: string; says: string }
  | { kind: "key-no-credit"; ends: string }
  /** the system asks for a password before the key can be read */
  | { kind: "key-locked" }
  /** the company has decided. `detail`: "Acme pays, through its own gateway" */
  | { kind: "company"; detail: string };

export type AgentAccountAction =
  | "sign-in"
  | "open-again"
  | "change"
  | "sign-out"
  | "use-key"
  | "replace-key"
  | "remove-key"
  | "check-again"
  | "unlock"
  /** says how to stop a key on this computer from paying */
  | "explain";

export interface AgentAccountRowProps {
  agent: AccountAgent;
  account: AgentAccountState;
  onAction?: (action: AgentAccountAction) => void;
}

const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ");
const isKey = (account: AgentAccountState) => account.kind.startsWith("key");

function describe(
  agent: AccountAgent,
  account: AgentAccountState,
): Pick<SetupRowProps, "detail" | "state"> {
  switch (account.kind) {
    case "signed-in":
      return {
        detail: join(account.who, account.plan, "this is who pays"),
        state: { tone: "ok", label: "Signed in" },
      };
    case "signed-out":
      return { detail: `${agent.program} has no account on this computer yet.` };
    case "signing-in":
      return {
        detail: `Finish on ${agent.maker}’s page.`,
        state: { tone: "busy", label: "Waiting" },
      };
    case "ends-soon":
      return {
        detail: join(account.who, account.plan, `ends ${account.when}`),
        state: { tone: "attention", label: "Ends soon" },
      };
    case "ended":
      return {
        detail: join(account.who, account.plan),
        state: { tone: "broken", label: "Sign-in ended" },
      };
    case "limit":
      return {
        detail: join(account.who, account.plan, account.says),
        state: { tone: "attention", label: "Limit reached" },
      };
    case "not-checked":
      return {
        detail: join(account.who, account.plan),
        state: { tone: "quiet", label: "Not checked", icon: Offline },
      };
    case "overridden":
      return {
        detail: `${account.variable} is set on this computer, so that key pays, not ${account.plan}.`,
        state: { tone: "attention", label: "Another key pays" },
      };
    case "key":
      return {
        detail: `Ends in ${account.ends} · in this computer’s keychain · this is what pays`,
        state: { tone: "ok", label: "Works" },
      };
    case "key-checking":
      return {
        detail: `Ends in ${account.ends} · asking for one small answer`,
        state: { tone: "busy", label: "Checking" },
      };
    case "key-rejected":
      return {
        detail: `Ends in ${account.ends} · ${account.says}`,
        state: { tone: "broken", label: "Rejected" },
      };
    case "key-no-credit":
      return {
        detail: `The key works. Add credit with ${agent.maker}, then check again.`,
        state: { tone: "attention", label: "Out of credit" },
      };
    case "key-locked":
      return { detail: "Your computer asks for your password first." };
    default:
      return { detail: account.detail, state: { tone: "quiet", label: "Set by your company" } };
  }
}

/** The one button for each state. `outline` when something is waiting for it. */
const ACTION: Record<
  AgentAccountState["kind"],
  { action: AgentAccountAction; label: string; outline?: boolean } | undefined
> = {
  "signed-in": { action: "change", label: "Change" },
  "signed-out": { action: "sign-in", label: "Sign in", outline: true },
  "signing-in": { action: "open-again", label: "Open again" },
  "ends-soon": { action: "sign-in", label: "Sign in again" },
  ended: undefined,
  limit: { action: "change", label: "Change" },
  "not-checked": undefined,
  overridden: { action: "explain", label: "What to do" },
  key: { action: "replace-key", label: "Replace" },
  "key-checking": undefined,
  "key-rejected": { action: "replace-key", label: "Replace", outline: true },
  "key-no-credit": { action: "check-again", label: "Check again" },
  "key-locked": { action: "unlock", label: "Unlock keychain", outline: true },
  company: undefined,
};

/** Only what can be taken away has a menu: a sign-in that is there, or a key that is kept. */
const REMOVE: Partial<
  Record<AgentAccountState["kind"], { action: AgentAccountAction; label: string }>
> = {
  "signed-in": { action: "sign-out", label: "Sign out…" },
  "ends-soon": { action: "sign-out", label: "Sign out…" },
  limit: { action: "sign-out", label: "Sign out…" },
  overridden: { action: "sign-out", label: "Sign out…" },
  key: { action: "remove-key", label: "Remove key…" },
  "key-rejected": { action: "remove-key", label: "Remove key…" },
  "key-no-credit": { action: "remove-key", label: "Remove key…" },
};

/**
 * Who pays for an agent: its own sign-in, or a key. It says only what the agent or the
 * provider reports, as an icon and a word, with one button for what comes next.
 */
export function AgentAccountRow({ agent, account, onAction }: AgentAccountRowProps) {
  const key = isKey(account);
  const name = key ? `${agent.maker} API key` : "Account";
  const action = ACTION[account.kind];
  const remove = REMOVE[account.kind];
  let more: ReactNode;
  if (account.kind === "signing-in") {
    more = (
      <p className={styles.note}>
        If the page shows a code, finish in a terminal instead: run{" "}
        <code className={styles.command}>{agent.signInCommand}</code>. Atelier never takes the code.
      </p>
    );
  } else if (account.kind === "ended") {
    more = (
      <div className={styles.ended}>
        <p role="alert" className={styles.problem}>
          <Icon icon={Problem} size={14} />
          <span>
            {agent.program}’s sign-in ended {account.when}. {account.consequence}
          </span>
        </p>
        <Button size="sm" onClick={() => onAction?.("sign-in")}>
          <Icon icon={Link} />
          Sign in again
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onAction?.("use-key")}>
          Use an API key
        </Button>
      </div>
    );
  }
  return (
    <SetupRow
      mark={<Icon icon={key ? Key : account.kind === "company" ? Organization : Account} />}
      name={name}
      {...describe(agent, account)}
      {...(action === undefined && remove === undefined
        ? {}
        : {
            action: (
              <>
                {action && (
                  <Button
                    variant={action.outline === true ? "outline" : "ghost"}
                    size="sm"
                    aria-label={`${action.label}: ${agent.name}, ${key ? "API key" : "account"}`}
                    onClick={() => onAction?.(action.action)}
                  >
                    {action.label}
                  </Button>
                )}
                {remove && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <IconButton
                          icon={More}
                          size="sm"
                          label={`More for ${agent.name}’s ${key ? "API key" : "account"}`}
                        />
                      }
                    />
                    <DropdownMenuContent align="end">
                      {!key && (
                        <DropdownMenuItem onClick={() => onAction?.("use-key")}>
                          <Icon icon={Key} />
                          Use an API key…
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => onAction?.(remove.action)}>
                        {remove.label}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </>
            ),
          })}
      {...(more === undefined ? {} : { children: more })}
    />
  );
}

export interface AgentAccountsProps extends ComponentProps<typeof SetupCard> {
  /** the drawing at the top, which says the same as the rows */
  connection: AgentConnectionProps;
}

/** The card for one agent: Atelier and the agent joined, then its program and its account. */
export function AgentAccounts({ connection, className, children, ...props }: AgentAccountsProps) {
  return (
    <SetupCard className={cn(styles.card, className)} {...props}>
      <div className={styles.band}>
        <AgentConnection {...connection} />
      </div>
      <div className={styles.rows}>{children}</div>
    </SetupCard>
  );
}

export interface ChangeAccountDialogProps extends Pick<SignInMethodsProps, "methods"> {
  open: boolean;
  agent: AccountAgent;
  /** the way it is signed in now */
  defaultMethod: string;
  /** the ways that are finished here and not in the browser: a pasted key */
  here?: readonly string[];
  onContinue?: (method: string) => void;
  onCancel?: () => void;
}

/** Which account the agent should use. Signing in is the agent's own, on its maker's page. */
export function ChangeAccountDialog({
  open,
  agent,
  methods,
  defaultMethod,
  here = [],
  onContinue,
  onCancel,
}: ChangeAccountDialogProps) {
  const [method, setMethod] = useState(defaultMethod);
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel?.();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Which account should {agent.program} use?</DialogTitle>
          <DialogDescription>
            {agent.program} opens {agent.maker}’s page in your browser. What you type there is
            between you and {agent.maker}.
          </DialogDescription>
        </DialogHeader>
        <SignInMethods methods={methods} value={method} onValueChange={setMethod} />
        <p className={styles.aside}>
          <Icon icon={TerminalView} />
          <span>
            This changes the account {agent.program} uses in the terminal too. A pasted key is used
            only by Atelier.
          </span>
        </p>
        <DialogFooter>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button onClick={() => onContinue?.(method)}>
            {here.includes(method) ? (
              "Continue"
            ) : (
              <>
                <Icon icon={Link} />
                Continue in browser
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface KeyDialogProps extends Omit<ApiKeyFormProps, "id"> {
  open: boolean;
  /** whose key it is: "Anthropic" */
  maker: string;
  /** there is a key already, and it stays until the new one works */
  replacing?: boolean;
  onCancel?: () => void;
}

/** A key in place of the sign-in, or in place of an older key. It is tested before it is saved. */
export function KeyDialog({ open, maker, replacing = false, onCancel, ...form }: KeyDialogProps) {
  const id = useId();
  const checking = form.state === "checking";
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel?.();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {replacing ? `Replace your ${maker} key` : `Use an ${maker} API key`}
          </DialogTitle>
          {replacing && (
            <DialogDescription>
              The old key is used until the new one has been tried and works.
            </DialogDescription>
          )}
        </DialogHeader>
        <ApiKeyForm id={id} {...form} />
        <DialogFooter>
          <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
          <Button type="submit" form={id} busy={checking}>
            {checking ? "Checking" : replacing ? "Replace key" : "Use this key"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const running = (count: number) =>
  count === 1
    ? "1 running session pauses where it is."
    : `${count} running sessions pause where they are.`;

export interface SignOutAgentDialogProps {
  open: boolean;
  agent: AccountAgent;
  /** sessions at work now */
  sessions?: number;
  onSignOut?: () => void;
  onCancel?: () => void;
}

/** Signing the agent out. The sign-in is shared with the terminal, so it says so and asks. */
export function SignOutAgentDialog({
  open,
  agent,
  sessions = 0,
  onSignOut,
  onCancel,
}: SignOutAgentDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out {agent.program} on this computer?</AlertDialogTitle>
          <AlertDialogDescription>
            This is {agent.program}’s own sign-in, so it signs out in the terminal too.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <DialogFacts
          facts={[
            ...(sessions === 0 ? [] : [{ icon: Paused, text: running(sessions) }]),
            { icon: Reveal, text: "Every session can still be read." },
          ]}
        />
        <AlertDialogFooter>
          <AlertDialogCancel variant="ghost" onClick={onCancel}>
            Stay signed in
          </AlertDialogCancel>
          <AlertDialogAction onClick={onSignOut}>Sign out {agent.program}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface RemoveKeyDialogProps {
  open: boolean;
  agent: AccountAgent;
  /** the account sessions go back to. Left out, there is none and they stop */
  account?: string;
  onRemove?: () => void;
  onCancel?: () => void;
}

/** Taking a pasted key out of the keychain: what the sessions run on afterwards. */
export function RemoveKeyDialog({
  open,
  agent,
  account,
  onRemove,
  onCancel,
}: RemoveKeyDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove your {agent.maker} key?</AlertDialogTitle>
          <AlertDialogDescription>
            It is taken out of this computer’s keychain. The key itself still works with{" "}
            {agent.maker}.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <DialogFacts
          facts={[
            account === undefined
              ? {
                  icon: Paused,
                  text: `${agent.program} has no other account here, so sessions wait until you sign in.`,
                }
              : {
                  icon: Account,
                  text: `Sessions go back to the account ${agent.program} is signed in to: ${account}.`,
                },
          ]}
        />
        <AlertDialogFooter>
          <AlertDialogCancel variant="ghost" onClick={onCancel}>
            Keep key
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onRemove}>
            Remove key
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
