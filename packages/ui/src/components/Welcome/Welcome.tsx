import { useEffect, useRef } from "react";
import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar } from "../Avatar/index.ts";
import { Badge } from "../Badge/index.ts";
import { Button } from "../Button/index.ts";
import { Mark } from "../Mark/index.ts";
import { DiamondField } from "./DiamondField.tsx";
import styles from "./Welcome.module.css";

export interface WelcomeProps {
  onGetStarted?: () => void;
  className?: string;
}

/**
 * The first screen anyone sees in the desktop app. It says what Atelier is by showing a piece
 * of work being made by people and agents, and has nothing to decide. The four pieces are one
 * story: Sam asks for a change, Maya asks her agent about it, the agent answers, and Jonas has
 * reviewed the code. They and the field behind them are pictures, hidden from screen readers:
 * to them the page is a heading and a button, and focus starts on the button.
 */
export function Welcome({ onGetStarted, className }: WelcomeProps) {
  const start = useRef<HTMLButtonElement>(null);
  useEffect(() => start.current?.focus(), []);
  return (
    <main data-slot="welcome" className={cn(styles.window, className)}>
      <div aria-hidden className={styles.pictures}>
        <DiamondField />
        <div className={cn(styles.piece, styles.asks)}>
          <p className={styles.who}>
            <Avatar name="Sam Okafor" presence={1} decorative />
            Sam
          </p>
          When a card payment fails, retry it before telling the customer.
        </div>
        <div className={cn(styles.piece, styles.mentions)}>
          <p className={styles.who}>
            <Avatar name="Maya Lindqvist" presence={2} decorative />
            Maya
          </p>
          <strong>@Design review</strong> does the waiting message follow our rules?
        </div>
        <div className={cn(styles.piece, styles.answers)}>
          <p className={styles.who}>
            <span className={styles.owned}>
              <AgentMark name="Design review" />
              <Avatar
                name="Maya Lindqvist"
                presence={2}
                size="sm"
                decorative
                className={cn(styles.owner)}
              />
            </span>
            Design review
            <span className={styles.quiet}>Maya’s agent</span>
          </p>
          Almost. It is clear, but 45 characters long. Notes under a button stay under 40.
        </div>
        <div className={cn(styles.piece, styles.reviews)}>
          <p className={styles.who}>
            <Avatar name="Jonas Weber" presence={4} decorative />
            Jonas
            <span className={styles.quiet}>reviewed the code</span>
            <Badge variant="success" className={styles.verdict}>
              Looks good
            </Badge>
          </p>
          The same key on every try now. Nobody pays twice, even if the bank is slow.
          <p className={styles.result}>
            3 files <span className={styles.added}>+108</span>{" "}
            <span className={styles.removed}>−4</span> · 6 tests passed
          </p>
        </div>
      </div>
      <div className={styles.words}>
        <p className={styles.name}>
          <Mark size={26} />
          Atelier
        </p>
        <h1 className={styles.heading}>
          Where software is
          <br />
          crafted together
        </h1>
        <Button ref={start} size="lg" className={cn(styles.start)} onClick={onGetStarted}>
          Get started
        </Button>
      </div>
    </main>
  );
}
