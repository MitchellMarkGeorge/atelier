import { useId, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar, type AvatarProps } from "../Avatar/index.ts";
import { Badge } from "../Badge/index.ts";
import { Button, buttonVariants } from "../Button/index.ts";
import { Card } from "../Card/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Comments,
  Forward,
  Problem,
  Ready,
  Rename,
  Soon,
  Submenu,
  TrustAsk,
  Unsure,
} from "../Icon/icons.ts";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "../Popover/index.ts";
import styles from "./CheckedSummary.module.css";

/**
 * What Atelier could find out about a line by itself. `checked`: it found the proof.
 * `unchecked`: there is nothing to check it against, which is not a fault. `mismatch`: the code
 * says otherwise.
 */
export type ClaimMark = "checked" | "unchecked" | "mismatch";

const MARK = {
  checked: { icon: Ready, words: "Checked" },
  unchecked: { icon: Unsure, words: "Not checked" },
  mismatch: { icon: Problem, words: "Does not match" },
} as const;

export interface ClaimProof {
  /** the link: "Prompt #1", "10:35", "See it" */
  label: string;
  /** a `SummaryProof`, in a popover. Left out, `onOpen` goes to it */
  content?: ReactNode;
  onOpen?: () => void;
}

export interface SummaryClaim {
  id: string;
  /** one thing, in a sentence */
  text: string;
  mark: ClaimMark;
  /** who decided it, or why it could not be checked: "Sam chose this over a longer wait" */
  about?: string;
  proof?: ClaimProof;
  /** the code has changed since */
  outdated?: boolean;
}

/** One line of the summary: whether it was checked, what it says, and where it comes from. */
function Claim({ claim }: { claim: SummaryClaim }) {
  const { icon, words } = MARK[claim.mark];
  const { proof } = claim;
  return (
    <li data-mark={claim.mark} className={styles.claim}>
      <Icon icon={icon} />
      <span className={styles.words}>
        <span>
          <span className={styles.srOnly}>{words}: </span>
          {claim.text}
        </span>
        {claim.about !== undefined && <span className={styles.quiet}>{claim.about}</span>}
      </span>
      {claim.outdated && (
        <Badge variant="warning">
          <Icon icon={Soon} />
          Out of date
        </Badge>
      )}
      {proof && <Proof proof={proof} about={claim.text} />}
    </li>
  );
}

function Proof({ proof, about }: { proof: ClaimProof; about: string }) {
  const name = `${proof.label}, ${about}`;
  if (proof.content === undefined) {
    return (
      <button type="button" aria-label={name} className={styles.proof} onClick={proof.onOpen}>
        {proof.label}
      </button>
    );
  }
  return (
    <Popover>
      <PopoverTrigger render={<button type="button" aria-label={name} className={styles.proof} />}>
        {proof.label}
      </PopoverTrigger>
      <PopoverContent align="end" className={cn(styles.popover)}>
        {proof.content}
      </PopoverContent>
    </Popover>
  );
}

export interface SummaryProofProps {
  /** "Tested, on this exact code" */
  title: string;
  /** where it is from: "From the recorded run, not from Claude’s own word" */
  source: string;
  facts: readonly SummaryClaim[];
  /** the buttons: Open the run */
  children?: ReactNode;
}

/** What a mark rests on: the recorded run, the diff or the prompt, never the agent's own word. */
export function SummaryProof({ title, source, facts, children }: SummaryProofProps) {
  return (
    <>
      <div className={styles.proofHead}>
        <PopoverTitle>{title}</PopoverTitle>
        <p className={styles.quiet}>{source}</p>
      </div>
      <ul className={cn(styles.claims, styles.facts)}>
        {facts.map((fact) => (
          <Claim key={fact.id} claim={fact} />
        ))}
      </ul>
      {children !== undefined && <div className={styles.proofFoot}>{children}</div>}
    </>
  );
}

const SECTIONS = [
  ["intent", "Intent"],
  ["decisions", "Decisions"],
  ["changed", "What changed"],
  ["tested", "Tested"],
  ["unexplained", "Not explained"],
] as const;

export type CheckedSections = Partial<
  Record<(typeof SECTIONS)[number][0], readonly SummaryClaim[]>
>;

export interface CheckedSummaryProps {
  sections: CheckedSections;
  /** what the first pass found, once there was one */
  checkedFirst?: {
    /** "6 found, 5 fixed, 1 answered by Sam" */
    text: string;
    agent: { name: string; mark?: ReactNode };
    onShow?: () => void;
  };
  /** the owner can change what it says */
  onEdit?: () => void;
}

/**
 * The Summary with every line checked: what was meant, decided and tested, each with a mark
 * for whether Atelier could check it, and a link to where it comes from. What nothing in the
 * session explains is said too. A reviewer always sees what could not be checked.
 */
export function CheckedSummary({ sections, checkedFirst, onEdit }: CheckedSummaryProps) {
  const id = useId();
  return (
    <Card role="group" aria-label="Summary" data-slot="checked-summary" className={cn(styles.card)}>
      <div className={styles.sections}>
        {SECTIONS.map(([key, heading]) => {
          const claims = sections[key];
          return claims === undefined || claims.length === 0 ? null : (
            <section key={key} className={styles.section}>
              <h3 id={`${id}-${key}`} className={styles.heading}>
                {heading}
              </h3>
              <ul aria-labelledby={`${id}-${key}`} className={styles.claims}>
                {claims.map((claim) => (
                  <Claim key={claim.id} claim={claim} />
                ))}
              </ul>
            </section>
          );
        })}
        {checkedFirst && (
          <section className={styles.section}>
            <h3 className={styles.heading}>Checked first</h3>
            <div className={styles.claim}>
              <AgentMark
                name={checkedFirst.agent.name}
                size="sm"
                {...(checkedFirst.agent.mark === undefined
                  ? {}
                  : { mark: checkedFirst.agent.mark })}
              />
              <span className={styles.words}>
                <span>{checkedFirst.text}</span>
                <span className={styles.quiet}>
                  By a fresh {checkedFirst.agent.name}. Its findings are open to you.
                </span>
              </span>
              {checkedFirst.onShow && (
                <Proof
                  proof={{ label: "Show", onOpen: checkedFirst.onShow }}
                  about="what the first pass found"
                />
              )}
            </div>
          </section>
        )}
      </div>
      {onEdit && (
        <div className={styles.foot}>
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <Icon icon={Rename} />
            Edit the summary
          </Button>
        </div>
      )}
    </Card>
  );
}

export interface SummaryMismatchProps {
  /** what the summary says: "a declined card is never retried" */
  says: string;
  /** what the code does, in a sentence or two */
  code: string;
  /** "errors.ts 14" */
  where: string;
  onOpen?: () => void;
  onCorrect?: () => void;
  onFix?: () => void;
}

/**
 * For the owner, before anyone is asked: a line of the summary that the code does not bear
 * out. Either one can be put right.
 */
export function SummaryMismatch({
  says,
  code,
  where,
  onOpen,
  onCorrect,
  onFix,
}: SummaryMismatchProps) {
  const id = useId();
  return (
    <Card
      role="group"
      aria-labelledby={id}
      data-slot="summary-mismatch"
      className={cn(styles.card)}
    >
      <div className={styles.mismatch}>
        <Icon icon={Problem} />
        <div className={styles.words}>
          <h3 id={id} className={styles.name}>
            The summary says {says}
          </h3>
          <p>{code}</p>
        </div>
      </div>
      <div className={styles.foot}>
        <button type="button" className={styles.where} onClick={onOpen}>
          {where}
        </button>
        <span className={styles.spacer} />
        <Button variant="ghost" size="sm" onClick={onCorrect}>
          Correct the summary
        </Button>
        <Button size="sm" onClick={onFix}>
          Fix the code
        </Button>
      </div>
    </Card>
  );
}

export interface BeforeTheyReadItProps {
  /** "Jonas" */
  reader: string;
  checked: number;
  wrong: number;
  children: ReactNode;
}

/** The Summary tab for the owner while something in it does not hold: how much was checked, then the cards. */
export function BeforeTheyReadIt({ reader, checked, wrong, children }: BeforeTheyReadItProps) {
  return (
    <div className={styles.stack}>
      <div className={styles.top}>
        <h2 className={styles.title}>Before {reader} reads it</h2>
        <span className={styles.quiet}>
          {checked} {checked === 1 ? "line" : "lines"} checked, {wrong}{" "}
          {wrong === 1 ? "does" : "do"} not hold
        </span>
      </div>
      {children}
    </div>
  );
}

export interface ReviewPlace {
  id: string;
  /** what to look at: "One key is now shared by every attempt" */
  title: string;
  /** why a person has to: "What Sam asked about. The bank must treat it as the same charge." */
  why: string;
  /** "retry.ts 6–12" */
  where: string;
}

export interface NeedsYouProps {
  /** who asked, what about, and when */
  asked?: { by: string; presence?: AvatarProps["presence"]; note: string; time: string };
  /** where a person is needed, most of all first */
  places: readonly ReviewPlace[];
  /** how many files changed in all */
  files: number;
  onOpen?: (id: string) => void;
  onStart?: () => void;
  onReadAll?: () => void;
}

const NUMBERS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/**
 * The first thing a reviewer reads: what they were asked, and the few places that need a
 * person, each with why. Nothing is hidden: every file is one press away. When nothing stands
 * out it says so, and that it is still theirs to decide.
 */
export function NeedsYou({ asked, places, files, onOpen, onStart, onReadAll }: NeedsYouProps) {
  const id = useId();
  const count = places.length;
  const readAll = (
    <Button variant={count === 0 ? "outline" : "ghost"} onClick={onReadAll}>
      {files === 1 ? "Read the file" : `Read all ${files} files`}
    </Button>
  );
  return (
    <Card role="group" aria-labelledby={id} data-slot="needs-you" className={cn(styles.card)}>
      {asked && (
        <div className={styles.asked}>
          <Avatar
            name={asked.by}
            size="sm"
            decorative
            {...(asked.presence === undefined ? {} : { presence: asked.presence })}
          />
          <span className={styles.words}>
            <q className={styles.name}>{asked.note}</q>
            <span className={styles.quiet}>
              {asked.by.split(" ")[0]} asked you · {asked.time}
            </span>
          </span>
        </div>
      )}
      <div className={styles.needs}>
        <h2 id={id} className={styles.title}>
          {count === 0
            ? "Nothing stands out"
            : `${NUMBERS[count] ?? count} ${count === 1 ? "place needs" : "places need"} you`}
        </h2>
        {count > 0 && (
          <span className={styles.quiet}>
            of {files} {files === 1 ? "file" : "files"}
          </span>
        )}
      </div>
      {count === 0 ? (
        <p className={styles.nothing}>
          The first pass found nothing left, and every line of the summary holds. It is still your
          call.
        </p>
      ) : (
        <ol className={styles.places}>
          {places.map((place, index) => (
            <li key={place.id}>
              <button type="button" className={styles.place} onClick={() => onOpen?.(place.id)}>
                <span aria-hidden className={styles.quiet}>
                  {index + 1}
                </span>
                <span className={styles.words}>
                  <span className={styles.name}>{place.title}</span>
                  <span className={styles.quiet}>{place.why}</span>
                </span>
                <span className={styles.quiet}>{place.where}</span>
                <Icon icon={Submenu} size={14} />
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className={cn(styles.actions, count === 0 && styles.bare)}>
        {count > 0 && (
          <Button onClick={onStart}>
            <Icon icon={TrustAsk} />
            Start with {count === 1 ? "this" : "these"}
          </Button>
        )}
        {readAll}
      </div>
    </Card>
  );
}

export interface WhyThisNeedsYouProps {
  /** in a few sentences: what was asked, and what this code decides */
  children: ReactNode;
  /** what it rests on: the fix, the test, what was asked */
  sources?: readonly { label: string; href: string }[];
  onComment?: () => void;
  /** goes to the next place. Left out on the last one */
  onNext?: () => void;
}

/** Under the lines of one place, in Changes: why a person has to read them. */
export function WhyThisNeedsYou({
  children,
  sources = [],
  onComment,
  onNext,
}: WhyThisNeedsYouProps) {
  const id = useId();
  return (
    <Card role="group" aria-labelledby={id} data-slot="why-this" className={cn(styles.card)}>
      <div className={styles.why}>
        <h3 id={id} className={styles.name}>
          Why this needs you
        </h3>
        <p>{children}</p>
        {sources.length > 0 && (
          <p className={styles.sources}>
            {sources.map((source) => (
              <a
                key={source.label}
                href={source.href}
                className={cn(buttonVariants({ variant: "link", size: "sm" }), styles.source)}
              >
                {source.label}
              </a>
            ))}
          </p>
        )}
      </div>
      <div className={styles.foot}>
        <Button variant="ghost" size="sm" onClick={onComment}>
          <Icon icon={Comments} />
          Comment
        </Button>
        <span className={styles.spacer} />
        {onNext && (
          <Button size="sm" onClick={onNext}>
            <Icon icon={Forward} />
            Next place
          </Button>
        )}
      </div>
    </Card>
  );
}
