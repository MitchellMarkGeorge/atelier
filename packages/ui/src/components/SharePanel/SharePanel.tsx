import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Button, IconButton } from "../Button/index.ts";
import {
  Command,
  CommandContext,
  CommandInput,
  CommandItem,
  CommandList,
} from "../Command/index.ts";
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
  DialogContent,
  DialogTitle,
} from "../Dialog/index.ts";
import { Field, FieldContent, FieldDescription, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Check,
  Close,
  Copy,
  OnlyYou,
  Organization,
  Share,
  ShareLink,
  type IconComponent,
} from "../Icon/icons.ts";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "../Popover/index.ts";
import { RadioGroup, RadioGroupItem } from "../RadioGroup/index.ts";
import { Switch } from "../Switch/index.ts";
import styles from "./SharePanel.module.css";

export interface SharePerson {
  id: string;
  name: string;
  presence?: AvatarProps["presence"];
  owner?: boolean;
  you?: boolean;
  /** invited, and has not opened it yet: when they were invited. "Invited at 10:02" */
  pending?: string;
}

export interface InviteSuggestion {
  id: string;
  name: string;
  /** a team, or an address */
  context?: string;
}

/** Who can find the session, from the fewest to the most. */
export type ShareAccess = "invited" | "team" | "organization";

/** A change that takes someone's access away, which is asked about once. */
export type Narrowing =
  | { kind: "remove"; person: SharePerson }
  | { kind: "access"; to: ShareAccess }
  | { kind: "link" }
  | { kind: "stop" };

export interface SharePanelProps {
  people: readonly SharePerson[];
  /** colleagues who are not in the session, to find by name */
  suggestions?: readonly InviteSuggestion[];
  /** invites someone found by name, or the address that was typed. They get in at once */
  onInvite?: (invite: { id: string } | { email: string }) => void;
  /** why an address cannot be invited: "Only people at Acme can join for now." */
  checkEmail?: (email: string) => string | undefined;
  /** someone new to Atelier was just invited. They need a one-time key */
  invitedByEmail?: string;
  /** left out when the organization turns these emails off, which leaves Copy link */
  onSendEmail?: () => void;
  onSendAgain?: (id: string) => void;
  onRemove?: (id: string) => void;

  access: ShareAccess;
  onAccessChange?: (access: ShareAccess) => void;
  team?: { name: string; people: number };
  organization: string;
  /** the organization decides who can find sessions: why */
  accessLocked?: string;

  /** the session's link */
  link: string;
  linkOn: boolean;
  onLinkChange?: (on: boolean) => void;

  ownAgents: boolean;
  onOwnAgentsChange?: (on: boolean) => void;
  /** the organization limits other people's agents: "Acme allows Claude and Codex. An admin set this." */
  agentsNote?: string;
  /** the organization turned them off: there is no switch */
  agentsOff?: boolean;

  /** says who loses access when a change takes it away: "Maya and Noor will lose access." */
  whoLosesAccess?: (change: Narrowing) => string;
  onStopSharing?: () => void;
  /** the viewer is not the owner: who is. Everything can be read and nothing changed */
  readOnlyFor?: string;
}

const RANK: Record<ShareAccess, number> = { invited: 0, team: 1, organization: 2 };
const EMAIL = /^\S+@\S+\.\S+$/;

function CopyLink({ link, primary = false }: { link: string; primary?: boolean }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    // the confirmation stays for two seconds
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <>
      <Button
        variant={primary ? "default" : "outline"}
        onClick={() => {
          void navigator.clipboard.writeText(link).then(() => setCopied(true));
        }}
      >
        <Icon icon={copied ? Check : Copy} />
        {copied ? "Copied" : "Copy link"}
      </Button>
      <span role="status" className={styles.srOnly}>
        {copied ? "Link copied" : ""}
      </span>
    </>
  );
}

const TITLE: Record<Narrowing["kind"], (change: Narrowing) => string> = {
  remove: (change) => `Remove ${change.kind === "remove" ? change.person.name : ""}?`,
  access: () => "Let fewer people find this session?",
  link: () => "Turn off the link?",
  stop: () => "Stop sharing this session?",
};
const CONFIRM: Record<Narrowing["kind"], (change: Narrowing) => string> = {
  remove: (change) => `Remove ${change.kind === "remove" ? change.person.name : ""}`,
  access: () => "Let fewer people find it",
  link: () => "Turn off the link",
  stop: () => "Stop sharing",
};

/** "Maya", "Maya and Noor", "Maya, Noor and 3 others" */
function firstNames(people: readonly SharePerson[]): string {
  const names = people.map((person) => person.name.split(" ")[0] ?? person.name);
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} others`;
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** Who a change takes access from, as far as the panel knows. `whoLosesAccess` can say more. */
function losing(change: Narrowing, people: readonly SharePerson[]): string {
  if (change.kind === "remove") {
    return `${change.person.name} will lose access. What they wrote stays.`;
  }
  if (change.kind === "access") {
    return "People who found it themselves will lose access. The people you invited stay.";
  }
  if (change.kind === "link") {
    return "People who joined with the link will lose access. What they wrote stays.";
  }
  const others = people.filter((person) => !person.owner);
  return others.length === 0
    ? "Nobody else will be able to open it."
    : `${firstNames(others)} will lose access. What they wrote stays.`;
}

/**
 * Opens a private session to other people: invite by name, who is in it, who can find it, the
 * link, and whether people can bring their own agents. Every change applies at once, and one
 * that takes access away asks first and names who loses it. There is nothing to set for each
 * person: everyone can read, write, suggest and ask their own agent, and only the owner
 * directs theirs. It goes in a `ShareDialog`, and once shared in a `SharePopover`.
 */
export function SharePanel({
  people,
  suggestions = [],
  onInvite,
  checkEmail,
  invitedByEmail,
  onSendEmail,
  onSendAgain,
  onRemove,
  access,
  onAccessChange,
  team,
  organization,
  accessLocked,
  link,
  linkOn,
  onLinkChange,
  ownAgents,
  onOwnAgentsChange,
  agentsNote,
  agentsOff = false,
  whoLosesAccess,
  onStopSharing,
  readOnlyFor,
}: SharePanelProps) {
  const [typed, setTyped] = useState("");
  // each invitation starts the field afresh: choosing someone would leave their name in it
  const [round, setRound] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (round > 0) field.current?.focus();
  }, [round]);
  // kept after an answer, so the question still has its words while it fades out
  const [asking, setAsking] = useState<Narrowing>();
  const [open, setOpen] = useState(false);
  const ask = (change: Narrowing) => {
    setAsking(change);
    setOpen(true);
  };
  const peopleId = useId();
  const accessId = useId();
  const readOnly = readOnlyFor !== undefined;

  const email = typed.trim();
  const problem = EMAIL.test(email) ? checkEmail?.(email) : undefined;
  const invites: InviteSuggestion[] =
    EMAIL.test(email) && problem === undefined
      ? [{ id: email, name: email, context: "Invite by email" }]
      : suggestions.filter((person) =>
          `${person.name} ${person.context ?? ""}`.toLowerCase().includes(email.toLowerCase()),
        );

  const apply = (change: Narrowing) => {
    if (change.kind === "remove") onRemove?.(change.person.id);
    else if (change.kind === "access") onAccessChange?.(change.to);
    else if (change.kind === "link") onLinkChange?.(false);
    else onStopSharing?.();
  };

  const options: { value: ShareAccess; icon: IconComponent; label: string; note?: string }[] = [
    { value: "invited", icon: OnlyYou, label: "Only people invited" },
    ...(team
      ? [
          {
            value: "team" as const,
            icon: Share,
            label: `Team ${team.name}`,
            note: `${team.people} people`,
          },
        ]
      : []),
    { value: "organization", icon: Organization, label: `Everyone at ${organization}` },
  ];

  return (
    <div data-slot="share-panel" className={styles.panel}>
      {readOnly ? (
        <p className={styles.note}>Ask {readOnlyFor} to change sharing.</p>
      ) : (
        <div className={styles.section}>
          <Command<InviteSuggestion>
            key={round}
            items={typed === "" ? [] : invites}
            itemToStringValue={(person) => person.name}
            filter={null}
            onValueChange={setTyped}
            className={cn(styles.invite)}
          >
            <CommandInput
              ref={field}
              aria-label="Add people by name"
              placeholder="Add people by name"
            />
            {/* always there, since the field says it controls it; empty, it takes no room */}
            <CommandList>
              {(person: InviteSuggestion) => (
                <CommandItem
                  key={person.id}
                  value={person}
                  onClick={() => {
                    onInvite?.(person.id === email ? { email } : { id: person.id });
                    setTyped("");
                    setRound(round + 1);
                  }}
                >
                  <Avatar name={person.name} size="sm" decorative />
                  {person.name}
                  {person.context !== undefined && (
                    <CommandContext>{person.context}</CommandContext>
                  )}
                </CommandItem>
              )}
            </CommandList>
          </Command>
          {typed !== "" && invites.length === 0 && (
            <p role="status" className={styles.note}>
              {problem ?? "Nobody by that name. Type their whole email address to invite them."}
            </p>
          )}
          {invitedByEmail !== undefined && (
            <div role="group" aria-label={`Invited ${invitedByEmail}`} className={styles.key}>
              <p className={styles.keyWords}>
                <strong>{invitedByEmail}</strong> is new to Atelier.{" "}
                {onSendEmail
                  ? "The email gives them a one-time key, which Atelier sends and doesn’t keep."
                  : "Send them the link yourself: it gives them a one-time key."}
              </p>
              <div className={styles.buttons}>
                {onSendEmail && <Button onClick={onSendEmail}>Send the email</Button>}
                <CopyLink link={link} primary={!onSendEmail} />
              </div>
            </div>
          )}
        </div>
      )}

      <section aria-labelledby={peopleId} className={styles.section}>
        <h3 id={peopleId} className={styles.heading}>
          People in this session
        </h3>
        <ul className={styles.people}>
          {people.map((person) => (
            <li key={person.id} className={styles.person}>
              <Avatar
                name={person.name}
                decorative
                {...(person.presence === undefined ? {} : { presence: person.presence })}
                className={cn(person.pending !== undefined && styles.waiting)}
              />
              <span className={styles.name}>
                {person.name}
                {person.you && <span className={styles.quiet}> you</span>}
                {person.pending !== undefined && (
                  <span className={styles.second}>{person.pending}</span>
                )}
              </span>
              {person.owner && <span className={styles.quiet}>Owner</span>}
              {person.pending !== undefined && onSendAgain && !readOnly && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Send again, to ${person.name}`}
                  onClick={() => onSendAgain(person.id)}
                >
                  Send again
                </Button>
              )}
              {!person.owner && !readOnly && (
                <IconButton
                  icon={Close}
                  label={`Remove ${person.name}`}
                  size="sm"
                  onClick={() => ask({ kind: "remove", person })}
                />
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section}>
        <h3 id={accessId} className={styles.heading}>
          Who can find it
        </h3>
        <RadioGroup
          aria-labelledby={accessId}
          value={access}
          disabled={readOnly || accessLocked !== undefined}
          onValueChange={(next: ShareAccess) => {
            if (RANK[next] < RANK[access]) ask({ kind: "access", to: next });
            else onAccessChange?.(next);
          }}
        >
          {options.map((option) => (
            <label key={option.value} className={styles.option}>
              <RadioGroupItem value={option.value} />
              <Icon icon={option.icon} />
              <span className={styles.name}>
                {option.label}
                {option.note !== undefined && <span className={styles.quiet}> {option.note}</span>}
              </span>
            </label>
          ))}
        </RadioGroup>
        {accessLocked !== undefined && <p className={styles.note}>{accessLocked}</p>}
      </section>

      <div className={styles.section}>
        <Field orientation="horizontal" disabled={readOnly} className={cn(styles.toggle)}>
          <Icon icon={ShareLink} />
          <FieldContent>
            <FieldLabel>Anyone at {organization} with the link can join</FieldLabel>
          </FieldContent>
          <Switch
            checked={linkOn}
            onCheckedChange={(on) => (on ? onLinkChange?.(true) : ask({ kind: "link" }))}
          />
        </Field>
        {linkOn && (
          <div className={styles.link}>
            <span className={styles.address}>{link.replace(/^https?:\/\//, "")}</span>
            <CopyLink link={link} />
          </div>
        )}
      </div>

      <div className={styles.section}>
        {agentsOff ? (
          <p className={cn(styles.toggle, styles.locked)}>
            <Icon icon={OnlyYou} />
            <span>
              Only the owner’s agents can join
              <span className={styles.second}>
                {agentsNote ?? `${organization} turned off other people’s agents.`}
              </span>
            </span>
          </p>
        ) : (
          <Field orientation="horizontal" disabled={readOnly} className={cn(styles.toggle)}>
            <FieldContent>
              <FieldLabel>People can bring their own agents</FieldLabel>
              <FieldDescription>
                What an agent reads goes to its maker.
                {agentsNote === undefined ? "" : ` ${agentsNote}`}
              </FieldDescription>
            </FieldContent>
            <Switch checked={ownAgents} onCheckedChange={(on) => onOwnAgentsChange?.(on)} />
          </Field>
        )}
      </div>

      {onStopSharing && !readOnly && (
        <div className={styles.section}>
          <Button
            variant="ghost"
            size="sm"
            className={cn(styles.stop)}
            onClick={() => ask({ kind: "stop" })}
          >
            Stop sharing
          </Button>
        </div>
      )}

      <AlertDialog open={open}>
        {asking && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{TITLE[asking.kind](asking)}</AlertDialogTitle>
              <AlertDialogDescription>
                {whoLosesAccess?.(asking) ?? losing(asking, people)}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel onClick={() => setOpen(false)}>
                Leave it as it is
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  apply(asking);
                  setOpen(false);
                }}
              >
                {CONFIRM[asking.kind](asking)}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}

export interface ShareDialogProps {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  /** the session's title */
  session: string;
  /** a `SharePanel` */
  children: ReactNode;
}

/** The panel as a dialog. Focus starts in the invite field and returns to the Share button. */
export function ShareDialog({ open, onOpenChange, session, children }: ShareDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange?.(next)}>
      <DialogContent className={cn(styles.surface)}>
        <DialogTitle className={cn(styles.title)}>Share “{session}”</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export interface SharePopoverProps {
  /** the Share button, or the people in the strip */
  trigger: ReactElement;
  session: string;
  /** a `SharePanel` */
  children: ReactNode;
}

/** The same content once the session is shared, as a menu under the people button. */
export function SharePopover({ trigger, session, children }: SharePopoverProps) {
  return (
    <Popover>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="end" className={cn(styles.surface, styles.menu)}>
        <PopoverTitle className={cn(styles.title)}>Share “{session}”</PopoverTitle>
        {children}
      </PopoverContent>
    </Popover>
  );
}

export interface ShareFirstTimeProps {
  open: boolean;
  /** who is joining: "Maya Lindqvist" */
  joining: string;
  onShare: () => void;
  onCancel: () => void;
}

/**
 * The first time a session is shared, before anything leaves the computer: who is joining,
 * what they can see, and what stays. Later invitations skip it.
 */
export function ShareFirstTime({ open, joining, onShare, onCancel }: ShareFirstTimeProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Share this session with {joining}?</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogDescription render={<div />} className={cn(styles.facts)}>
          <p>
            <strong>They can see</strong> the conversation, what changed, and the names of the
            repositories in it. They can write, suggest, and ask their own agent.
          </p>
          <p>
            <strong>Your files stay on this computer,</strong> and so do your agent’s sign-in and
            the rest of the folder. Keys and passwords Atelier recognises are hidden.
          </p>
          <p>
            <strong>It is locked before it leaves.</strong> Only the people you add can open it, and
            Atelier cannot read it.
          </p>
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Not now</AlertDialogCancel>
          <AlertDialogAction onClick={onShare}>Share and send</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
