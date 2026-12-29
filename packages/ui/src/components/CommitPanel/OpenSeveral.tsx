import { useId, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { Forward, Problem, TrustEdit, TrustRisky } from "../Icon/icons.ts";
import { SearchSelect } from "../RepoPicker/SearchSelect.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../Select/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import { Switch } from "../Switch/index.ts";
import styles from "./CommitPanel.module.css";
import { MessageFields, TITLE_LIMIT, type CommitMessage } from "./MessageFields.tsx";

export interface RepositoryChange {
  id: string;
  /** "acme/payments-api" */
  name: string;
  files: number;
  /** the message that was proposed. Left out while it is being written, or when nobody could */
  message?: CommitMessage;
  /** the branch it goes into, and the others it could */
  into: string;
  branches: readonly string[];
}

export interface SeveralRequest {
  requests: (CommitMessage & { id: string; into: string })[];
  /** the repository whose pull request should merge first */
  first?: string;
  draft: boolean;
}

export interface OpenSeveralProps {
  /** the ones that changed, two at least. One that did not gets no commit and no pull request */
  repositories: readonly RepositoryChange[];
  /** who writes the messages: "Claude" */
  writtenBy: string;
  writing?: boolean;
  /** they credit it beside their author */
  credited?: boolean;
  onSubmit?: (request: SeveralRequest) => void;
  /** what is being done now */
  step?: "committing" | "pushing" | "opening";
  /** a `SeveralNotice`, or a card that asks for something first */
  notice?: ReactNode;
}

const STEP = { committing: "Committing", pushing: "Pushing", opening: "Opening" } as const;
const NO_ORDER = "";

/**
 * From the changes to a pull request in each repository that changed: a message for each, which
 * should merge first, and one button for all of them. They are opened together and each links
 * to the others. If one cannot be committed, none is pushed.
 */
export function OpenSeveral({
  repositories,
  writtenBy,
  writing = false,
  credited = false,
  onSubmit,
  step,
  notice,
}: OpenSeveralProps) {
  const id = useId();
  const [own, setOwn] = useState<Record<string, CommitMessage>>({});
  const [into, setInto] = useState<Record<string, string>>({});
  const [first, setFirst] = useState(NO_ORDER);
  const [draft, setDraft] = useState(false);
  const count = repositories.length;
  const all = count === 2 ? "both" : `all ${count}`;
  const All = count === 2 ? "Both" : `All ${count}`;
  const busy = step !== undefined;
  const messageOf = (item: RepositoryChange) =>
    own[item.id] ?? item.message ?? { title: "", body: "" };
  const ready = repositories.every((item) => messageOf(item).title.trim() !== "");
  const orders = [
    { value: NO_ORDER, label: "No order" },
    ...repositories.map((item) => ({ value: item.id, label: item.name })),
  ];
  return (
    <form
      aria-labelledby={id}
      data-slot="open-several"
      className={styles.panel}
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready || busy) return;
        onSubmit?.({
          requests: repositories.map((item) => ({
            id: item.id,
            title: messageOf(item).title.trim(),
            body: messageOf(item).body.trim(),
            into: into[item.id] ?? item.into,
          })),
          ...(first === NO_ORDER ? {} : { first }),
          draft,
        });
      }}
    >
      <div className={styles.head}>
        <h2 id={id} className={styles.heading}>
          Open {count} pull requests
        </h2>
        <span className={styles.spacer} />
        {credited && !writing && (
          <span className={styles.quiet}>
            {All} credit {writtenBy}
          </span>
        )}
      </div>
      {notice}
      {repositories.map((item) => {
        const message = messageOf(item);
        const long = message.title.length > TITLE_LIMIT;
        const waiting = writing && item.message === undefined;
        const limitId = `${id}-${item.id}`;
        return (
          <section key={item.id} aria-label={item.name} className={styles.message}>
            <div className={styles.head}>
              <h3 className={styles.repository}>{item.name}</h3>
              <span className={styles.quiet}>
                {item.files} {item.files === 1 ? "file" : "files"}
              </span>
              <span className={styles.spacer} />
              <span className={styles.quiet}>Into</span>
              <SearchSelect
                label={`Into, ${item.name}`}
                options={item.branches}
                value={into[item.id] ?? item.into}
                search="Find a branch"
                empty="No branches match."
                disabled={busy}
                onValueChange={(next) => setInto({ ...into, [item.id]: next })}
              />
            </div>
            <MessageFields
              message={message}
              of={item.name}
              onChange={(part) => setOwn({ ...own, [item.id]: { ...message, ...part } })}
              readOnly={busy}
              writing={waiting}
              own={own[item.id] !== undefined}
              {...(long ? { describedBy: limitId } : {})}
            />
            {long && (
              <p id={limitId} className={styles.long}>
                <Icon icon={Problem} size={14} />
                {message.title.length} characters. GitHub cuts titles after {TITLE_LIMIT}.
              </p>
            )}
          </section>
        );
      })}
      {writing && (
        <p role="status" className={styles.under}>
          <StatusDot state="working" />
          {writtenBy} is reading the changes in {all}. You can type your own now.
        </p>
      )}
      <div className={styles.rows}>
        <div className={styles.row}>
          <Icon icon={Forward} />
          <span id={`${id}-first`}>Merge first</span>
          <span className={styles.spacer} />
          <Select
            items={orders}
            value={first}
            disabled={busy}
            onValueChange={(next) => {
              if (next !== null) setFirst(next);
            }}
          >
            <SelectTrigger aria-labelledby={`${id}-first`} className={cn(styles.order)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {orders.map((order) => (
                <SelectItem key={order.value} value={order.value}>
                  {order.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <label className={styles.row}>
          <Icon icon={TrustEdit} />
          Open {all} as drafts
          <span className={styles.spacer} />
          <Switch checked={draft} disabled={busy} onCheckedChange={setDraft} />
        </label>
      </div>
      <div className={styles.foot}>
        <Badge variant="risky">
          <Icon icon={TrustRisky} />
          Risky
        </Badge>
        <span className={styles.quiet}>Pushes to {count} repositories</span>
        <span className={styles.spacer} />
        <Button type="submit" busy={busy} disabled={!ready}>
          {step === undefined ? `Commit, push and open ${all}` : STEP[step]}
        </Button>
      </div>
    </form>
  );
}
