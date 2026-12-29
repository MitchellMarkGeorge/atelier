import { useEffect, useId, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Card } from "../Card/index.ts";
import { Field, FieldDescription, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import { Branch, Changes, Problem, Regenerate, TrustEdit, TrustRisky } from "../Icon/icons.ts";
import { Input } from "../Input/index.ts";
import { SearchSelect } from "../RepoPicker/SearchSelect.tsx";
import { Skeleton } from "../Skeleton/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import { Switch } from "../Switch/index.ts";
import styles from "./CommitPanel.module.css";

export interface CommitMessage {
  title: string;
  body: string;
}

export interface CommitRequest extends CommitMessage {
  into: string;
  draft: boolean;
}

/** GitHub shortens a longer title in its lists. */
const TITLE_LIMIT = 72;

export interface CommitPanelProps {
  /** "acme/storefront" */
  repository: string;
  /** who wrote the message: "Claude", or the text generator that did */
  writtenBy: string;
  /** the message that was proposed. Left out while it is being written */
  message?: CommitMessage;
  /** it is being written, and the person can write their own meanwhile */
  writing?: boolean;
  onWriteAgain?: () => void;
  /** who the commit credits beside its author: "Co-authored by Claude" */
  credit?: string;
  files: number;
  added: number;
  removed: number;
  /** they are committed already, so there is only the push: "3 commits, by you and Claude" */
  committed?: string;
  onSeeFiles?: () => void;
  /** the branch it goes into, and the others it could */
  into: string;
  branches: readonly string[];
  onSubmit?: (request: CommitRequest) => void;
  /** what is being done now */
  step?: "committing" | "pushing" | "opening";
  /** a `CommitNotice`, or a card that asks for something first */
  notice?: ReactNode;
}

const STEP = { committing: "Committing", pushing: "Pushing", opening: "Opening" } as const;

/**
 * From the changes to one pull request: the message, what goes in, where it goes, and one
 * button that commits, pushes and opens. It leaves the computer, so it carries the Risky chip
 * and names where it goes. A message the person has changed is theirs: a newer proposal never
 * replaces it unless they ask for one.
 */
export function CommitPanel({
  repository,
  writtenBy,
  message,
  writing = false,
  onWriteAgain,
  credit,
  files,
  added,
  removed,
  committed,
  onSeeFiles,
  into: firstInto,
  branches,
  onSubmit,
  step,
  notice,
}: CommitPanelProps) {
  const headingId = useId();
  const limitId = useId();
  const [own, setOwn] = useState<CommitMessage>();
  const [into, setInto] = useState(firstInto);
  const [draft, setDraft] = useState(false);
  const shown = own ?? message ?? { title: "", body: "" };
  const change = (part: Partial<CommitMessage>) => setOwn({ ...shown, ...part });
  const long = shown.title.length > TITLE_LIMIT;
  const busy = step !== undefined;
  const label = committed === undefined ? "Commit, push and open" : "Push and open";
  return (
    <form
      aria-labelledby={headingId}
      data-slot="commit-panel"
      className={styles.panel}
      onSubmit={(event) => {
        event.preventDefault();
        if (shown.title.trim() !== "" && !busy) {
          onSubmit?.({ title: shown.title.trim(), body: shown.body.trim(), into, draft });
        }
      }}
    >
      <h2 id={headingId} className={styles.heading}>
        Open a pull request
      </h2>
      {notice}
      <div className={styles.message}>
        <div className={styles.head}>
          <span className={styles.label}>
            {committed === undefined ? "Commit message" : "Title"}
          </span>
          {!writing && message && own === undefined && (
            <span className={styles.quiet}>by {writtenBy}</span>
          )}
          <span className={styles.spacer} />
          {onWriteAgain && (
            <Button
              variant="ghost"
              size="sm"
              disabled={writing || busy}
              onClick={() => {
                setOwn(undefined);
                onWriteAgain();
              }}
            >
              <Icon icon={Regenerate} />
              Write again
            </Button>
          )}
        </div>
        <div className={styles.fields} data-long={long || undefined}>
          {/* one line of words, which wraps when it is long so that all of it can be read */}
          <textarea
            rows={1}
            aria-label="Title"
            aria-describedby={long ? limitId : undefined}
            className={styles.title}
            value={shown.title}
            readOnly={busy}
            placeholder={writing ? "" : "What this does, in one line"}
            onChange={(event) => change({ title: event.target.value.replaceAll("\n", " ") })}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
          />
          <textarea
            aria-label="Description"
            className={styles.body}
            rows={3}
            value={shown.body}
            readOnly={busy}
            placeholder={writing ? "" : "Why, and anything to know. You can leave it empty"}
            onChange={(event) => change({ body: event.target.value })}
          />
          {writing && own === undefined && (
            <div className={styles.writing}>
              <Skeleton style={{ width: "55%", height: 10 }} />
              <Skeleton style={{ width: "85%", height: 10 }} />
              <Skeleton style={{ width: "70%", height: 10 }} />
            </div>
          )}
          {credit !== undefined && !writing && <p className={styles.credit}>{credit}</p>}
        </div>
        <p role="status" className={styles.under}>
          {writing && own === undefined ? (
            <>
              <StatusDot state="working" />
              {writtenBy} is reading the changes. You can write your own now.
            </>
          ) : (
            long && (
              <span id={limitId} className={styles.long}>
                <Icon icon={Problem} size={14} />
                {shown.title.length} characters. GitHub cuts titles after {TITLE_LIMIT}.
              </span>
            )
          )}
        </p>
      </div>
      <div className={styles.rows}>
        <div className={styles.row}>
          <Icon icon={Changes} />
          {onSeeFiles ? (
            <button type="button" className={styles.link} onClick={onSeeFiles}>
              {committed ?? `${files} ${files === 1 ? "file" : "files"} in one commit`}
            </button>
          ) : (
            <span>{committed ?? `${files} ${files === 1 ? "file" : "files"} in one commit`}</span>
          )}
          <span className={styles.spacer} />
          <span className={styles.counts}>
            <span className={styles.added}>+{added}</span>{" "}
            <span className={styles.removed}>−{removed}</span>
          </span>
        </div>
        <div className={styles.row}>
          <Icon icon={Branch} />
          Into
          <span className={styles.spacer} />
          <SearchSelect
            label="Into"
            options={branches}
            value={into}
            search="Find a branch"
            empty="No branches match."
            disabled={busy}
            onValueChange={setInto}
          />
        </div>
        <label className={styles.row}>
          <Icon icon={TrustEdit} />
          Open as a draft
          <span className={styles.spacer} />
          <Switch checked={draft} disabled={busy} onCheckedChange={setDraft} />
        </label>
      </div>
      <div className={styles.foot}>
        <Badge variant="risky">
          <Icon icon={TrustRisky} />
          Risky
        </Badge>
        <span className={styles.quiet}>Pushes to {repository}</span>
        <span className={styles.spacer} />
        <Button type="submit" busy={busy} disabled={shown.title.trim() === ""}>
          {step === undefined ? label : STEP[step]}
        </Button>
      </div>
    </form>
  );
}

export interface CommitIdentityProps {
  name?: string;
  email?: string;
  onSave?: (identity: { name: string; email: string; everywhere: boolean }) => void;
}

/** git has no name or address on this computer, and cannot commit without them. */
export function CommitIdentity({ name = "", email = "", onSave }: CommitIdentityProps) {
  const [who, setWho] = useState({ name, email });
  const ready = who.name.trim() !== "" && who.email.includes("@");
  const save = (everywhere: boolean) => {
    if (ready) onSave?.({ name: who.name.trim(), email: who.email.trim(), everywhere });
  };
  return (
    <Card className={cn(styles.card)}>
      <form
        className={styles.ask}
        onSubmit={(event) => {
          event.preventDefault();
          save(true);
        }}
      >
        <h3 className={styles.question}>Who should this commit be from?</h3>
        <div className={styles.pair}>
          <Field>
            <FieldLabel>Name</FieldLabel>
            <Input
              value={who.name}
              autoComplete="name"
              onChange={(event) => setWho({ ...who, name: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>Email</FieldLabel>
            <Input
              type="email"
              value={who.email}
              autoComplete="email"
              onChange={(event) => setWho({ ...who, email: event.target.value })}
            />
          </Field>
        </div>
        <p className={styles.quiet}>
          git has no name or email on this computer. This saves them for every repository.
        </p>
        <div className={styles.buttons}>
          <Button type="submit" size="sm" disabled={!ready}>
            Save and commit
          </Button>
          <Button variant="ghost" size="sm" disabled={!ready} onClick={() => save(false)}>
            Only for this repository
          </Button>
        </div>
      </form>
    </Card>
  );
}

export interface CommitHookFailedProps {
  /** "pre-commit" */
  hook: string;
  /** what it printed */
  output: string;
  onFix?: () => void;
  onRetry?: () => void;
  onOpenEditor?: () => void;
}

/** The person's own hook said no. Nothing was committed, and Atelier never goes around one. */
export function CommitHookFailed({
  hook,
  output,
  onFix,
  onRetry,
  onOpenEditor,
}: CommitHookFailedProps) {
  return (
    <Card role="alert" className={cn(styles.card)}>
      <div className={styles.ask}>
        <h3 className={styles.question}>Your {hook} hook stopped the commit</h3>
        <pre tabIndex={0} aria-label={`What ${hook} printed`} className={styles.output}>
          {output}
        </pre>
        <div className={styles.buttons}>
          <Button size="sm" onClick={onFix}>
            Fix it with Claude
          </Button>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try again
          </Button>
          <Button variant="ghost" size="sm" onClick={onOpenEditor}>
            Open in your editor
          </Button>
        </div>
      </div>
      <p className={styles.promise}>Nothing was committed or pushed. Atelier never skips a hook.</p>
    </Card>
  );
}

export interface RenameBranchProps {
  repository: string;
  /** what it does not take: "atelier/…" */
  refused: string;
  /** a name that would be taken */
  suggestion: string;
  /** the rule, in a sentence: "Its rule asks for your name first." */
  rule: string;
  onRename?: (name: string) => void;
  onSeeRule?: () => void;
}

/** The repository does not take branches with this name. */
export function RenameBranch({
  repository,
  refused,
  suggestion,
  rule,
  onRename,
  onSeeRule,
}: RenameBranchProps) {
  const [name, setName] = useState(suggestion);
  useEffect(() => setName(suggestion), [suggestion]);
  return (
    <Card className={cn(styles.card)}>
      <form
        className={styles.ask}
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() !== "") onRename?.(name.trim());
        }}
      >
        <h3 className={styles.question}>
          {repository} does not accept branches named {refused}
        </h3>
        <Field>
          <FieldLabel>Branch name</FieldLabel>
          <Input
            value={name}
            spellCheck={false}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
          />
          <FieldDescription>{rule}</FieldDescription>
        </Field>
        <div className={styles.buttons}>
          <Button type="submit" size="sm" disabled={name.trim() === ""}>
            Rename and push
          </Button>
          <Button variant="ghost" size="sm" onClick={onSeeRule}>
            See the rule
          </Button>
        </div>
      </form>
    </Card>
  );
}
