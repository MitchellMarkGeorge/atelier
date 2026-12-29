import { useState } from "react";
import { cn } from "../../lib/cn.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Button } from "../Button/index.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DialogFacts,
  type DialogFact,
} from "../Dialog/index.ts";
import { Field, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Browser,
  Comments,
  Desktop,
  Email,
  Reveal,
  Share,
  ThisComputer,
  type IconComponent,
} from "../Icon/icons.ts";
import { Input } from "../Input/index.ts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../Select/index.ts";
import { SettingsGroup, SettingsRow } from "../SettingsLayout/index.ts";
import { ServiceMark, type AccountService } from "../SignUp/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import styles from "./AccountSettings.module.css";

export interface SignedInDevice {
  id: string;
  /** "Sam’s MacBook Pro", "Chrome on macOS" */
  name: string;
  /** where Atelier is used from: the one in front of the person, another computer, or a browser */
  kind: "this" | "computer" | "browser";
  /** "Desktop app · last here on 19 Dec". This one is described by itself */
  detail?: string;
  /** whether its runner answers. A browser has none */
  online?: boolean;
}

const DEVICE: Record<SignedInDevice["kind"], IconComponent> = {
  this: ThisComputer,
  computer: Desktop,
  browser: Browser,
};

export interface AccountSettingsProps {
  person: {
    name: string;
    presence?: AvatarProps["presence"];
    /** "@samokafor · name and picture come from GitHub" */
    detail: string;
  };
  /** the addresses the person has confirmed */
  emails: readonly string[];
  /** where Atelier writes to them */
  email: string;
  onEmailChange?: (email: string) => void;
  /** everywhere the account is signed in, this computer first */
  devices: readonly SignedInDevice[];
  /** asks first: `SignOutDialog` */
  onSignOut?: () => void;
  /** at once, since signing in again there undoes it */
  onSignOutDevice?: (id: string) => void;
  /** asks first: `DeleteAccountDialog` */
  onDelete?: () => void;
}

/** The Account page of Settings: who is signed in, where, and how to leave. */
export function AccountSettings({
  person,
  emails,
  email,
  onEmailChange,
  devices,
  onSignOut,
  onSignOutDevice,
  onDelete,
}: AccountSettingsProps) {
  return (
    <>
      <SettingsGroup aria-label="You">
        <SettingsRow
          button
          mark={
            <Avatar
              name={person.name}
              decorative
              {...(person.presence === undefined ? {} : { presence: person.presence })}
            />
          }
          label={person.name}
          description={person.detail}
        >
          <Button variant="outline" size="sm" onClick={onSignOut}>
            Sign out
          </Button>
        </SettingsRow>
        <SettingsRow
          label="Email"
          description="Where Atelier writes to you"
          button={emails.length < 2}
        >
          {emails.length < 2 ? (
            <span className={styles.only}>{email}</span>
          ) : (
            <Select
              value={email}
              onValueChange={(next) => {
                if (next !== null) onEmailChange?.(next);
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {emails.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup heading="Signed in on">
        {devices.map((device) => (
          <SettingsRow
            key={device.id}
            button
            mark={<Icon icon={DEVICE[device.kind]} />}
            label={device.name}
            description={device.kind === "this" ? "This computer" : device.detail}
          >
            {device.online !== undefined && (
              <span className={styles.state}>
                <StatusDot state={device.online ? "done" : "idle"} />
                {device.online ? "Online" : "Not connected"}
              </span>
            )}
            {device.kind !== "this" && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Sign out on ${device.name}`}
                onClick={() => onSignOutDevice?.(device.id)}
              >
                Sign out
              </Button>
            )}
          </SettingsRow>
        ))}
      </SettingsGroup>
      <SettingsGroup heading="Leave">
        <SettingsRow
          button
          label="Delete your account"
          description="Removes what Atelier’s servers hold. Your work on this computer stays."
        >
          <Button variant="outline" size="sm" onClick={onDelete}>
            Delete account
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </>
  );
}

const ADDS: readonly { icon: IconComponent; label: string; description: string }[] = [
  {
    icon: Share,
    label: "Share a session",
    description:
      "Invite people by name or by link. They join from a browser and see the same screen.",
  },
  {
    icon: Desktop,
    label: "Join other people’s sessions",
    description: "Read, comment and suggest, on any computer or in a browser.",
  },
  {
    icon: Reveal,
    label: "Reviews",
    description: "Ask a teammate, and get their comments in the session.",
  },
];

export interface NoAccountSettingsProps {
  onService?: (service: AccountService) => void;
  onEmail?: () => void;
}

/** The Account page for someone who works without one: what it adds, once, and how to have it. */
export function NoAccountSettings({ onService, onEmail }: NoAccountSettingsProps) {
  return (
    <>
      <SettingsGroup aria-label="What an account adds">
        {ADDS.map((item) => (
          <SettingsRow
            key={item.label}
            button
            mark={<Icon icon={item.icon} />}
            label={item.label}
            description={item.description}
          />
        ))}
      </SettingsGroup>
      <div className={styles.ways}>
        <Button onClick={() => onService?.("github")}>
          <ServiceMark service="github" />
          Continue with GitHub
        </Button>
        <Button variant="outline" onClick={() => onService?.("google")}>
          <ServiceMark service="google" />
          Continue with Google
        </Button>
        <Button variant="outline" onClick={onEmail}>
          <Icon icon={Email} />
          Continue with email
        </Button>
        <p className={styles.note}>
          Your sessions stay on this computer. Your agent’s own account is separate and stays as it
          is.
        </p>
      </div>
    </>
  );
}

const sessions = (count: number) => `${count} shared ${count === 1 ? "session" : "sessions"}`;
const STAYS: DialogFact = {
  kind: "stays",
  text: "Your sessions and history stay on this computer, and Claude Code stays signed in.",
};

export interface SignOutDialogProps {
  open: boolean;
  /** how many sessions the person shares */
  shared?: number;
  onSignOut?: () => void;
  onCancel?: () => void;
}

/** Signing out of Atelier on this computer: what stays comes first. */
export function SignOutDialog({ open, shared = 0, onSignOut, onCancel }: SignOutDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sign out on this computer?</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogDescription render={<div />} className={cn(styles.facts)}>
          <DialogFacts
            facts={[
              STAYS,
              ...(shared === 0
                ? []
                : [
                    {
                      icon: Share,
                      text: `${sessions(shared)} ${shared === 1 ? "stays" : "stay"} open to read. Suggestions from other people wait until you sign in again.`,
                    },
                  ]),
            ]}
          />
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel variant="ghost" onClick={onCancel}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction onClick={onSignOut}>Sign out</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export interface DeleteAccountDialogProps {
  open: boolean;
  /** what has to be typed: the handle, or the email address */
  handle: string;
  shared?: number;
  /** it is being deleted, and the dialog stays */
  deleting?: boolean;
  /** it was not deleted: why, and what to do */
  error?: string;
  onDelete?: () => void;
  onCancel?: () => void;
}

/**
 * Deleting the account: what goes, what stays under the person's name, and what is safe. It is
 * the one setting that takes something from other people, so the handle has to be typed.
 */
export function DeleteAccountDialog({ open, onCancel, ...props }: DeleteAccountDialogProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        {/* inside, so that what was typed is gone when it is opened again */}
        <DeleteAccount {...props} {...(onCancel === undefined ? {} : { onCancel })} />
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteAccount({
  handle,
  shared = 0,
  deleting = false,
  error,
  onDelete,
  onCancel,
}: Omit<DeleteAccountDialogProps, "open">) {
  const [typed, setTyped] = useState("");
  const matches = typed.trim() === handle;
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (matches && !deleting) onDelete?.();
      }}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>Delete your Atelier account?</AlertDialogTitle>
        <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
      </AlertDialogHeader>
      <DialogFacts
        facts={[
          ...(shared === 0
            ? []
            : [
                {
                  kind: "goes" as const,
                  text: `${sessions(shared)} ${shared === 1 ? "is" : "are"} deleted from Atelier’s servers. The people in ${shared === 1 ? "it" : "them"} lose access.`,
                },
              ]),
          {
            icon: Comments,
            text: "What you wrote in other people’s sessions stays there, under your name.",
          },
          STAYS,
        ]}
      />
      <Field>
        <FieldLabel>Type {handle} to go on</FieldLabel>
        <Input
          value={typed}
          autoComplete="off"
          spellCheck={false}
          readOnly={deleting}
          onChange={(event) => setTyped(event.target.value)}
        />
      </Field>
      {error !== undefined && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <AlertDialogFooter>
        <AlertDialogCancel variant="ghost" disabled={deleting} onClick={onCancel}>
          Keep account
        </AlertDialogCancel>
        <AlertDialogAction
          type="submit"
          variant="destructive"
          busy={deleting}
          disabled={!matches && !deleting}
        >
          {deleting ? "Deleting account" : "Delete account"}
        </AlertDialogAction>
      </AlertDialogFooter>
    </form>
  );
}
