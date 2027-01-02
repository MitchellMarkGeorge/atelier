import { Skeleton } from "../Skeleton/index.ts";
import styles from "./CommitPanel.module.css";

export interface CommitMessage {
  title: string;
  body: string;
}

/** GitHub shortens a longer title in its lists. */
export const TITLE_LIMIT = 72;

export interface MessageFieldsProps {
  message: CommitMessage;
  onChange: (part: Partial<CommitMessage>) => void;
  /** which repository's it is, when there is more than one: it is in both fields' names */
  of?: string;
  readOnly: boolean;
  /** it is being written */
  writing: boolean;
  /** the person has written their own meanwhile */
  own: boolean;
  /** the title is too long, and this says so */
  describedBy?: string;
  credit?: string;
}

/** A commit's title and description, in one outline, as a commit is one thing. */
export function MessageFields({
  message,
  onChange,
  of,
  readOnly,
  writing,
  own,
  describedBy,
  credit,
}: MessageFieldsProps) {
  const named = (field: string) => (of === undefined ? field : `${field}, ${of}`);
  return (
    <div className={styles.fields} data-long={describedBy !== undefined || undefined}>
      {/* one line of words, which wraps when it is long so that all of it can be read */}
      <textarea
        rows={1}
        aria-label={named("Title")}
        aria-describedby={describedBy}
        className={styles.title}
        value={message.title}
        readOnly={readOnly}
        placeholder={writing ? "" : "What this does, in one line"}
        onChange={(event) => onChange({ title: event.target.value.replaceAll("\n", " ") })}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      <textarea
        aria-label={named("Description")}
        className={styles.body}
        rows={of === undefined ? 3 : 2}
        value={message.body}
        readOnly={readOnly}
        placeholder={writing ? "" : "Why, and anything to know. You can leave it empty"}
        onChange={(event) => onChange({ body: event.target.value })}
      />
      {writing && !own && (
        <div className={styles.writing}>
          <Skeleton style={{ width: "55%", height: 10 }} />
          <Skeleton style={{ width: "85%", height: 10 }} />
          <Skeleton style={{ width: "70%", height: 10 }} />
        </div>
      )}
      {credit !== undefined && !writing && <p className={styles.credit}>{credit}</p>}
    </div>
  );
}
