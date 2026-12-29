import { cn } from "../../lib/cn.ts";
import { AgentMark } from "../AgentPicker/index.ts";
import { Avatar } from "../Avatar/index.ts";
import { Icon } from "../Icon/index.ts";
import { Check, Submenu } from "../Icon/icons.ts";
import styles from "./SharedSessionPicture.module.css";

/**
 * What an account adds, as a picture: Sam's session with Maya and Jonas in it, a comment from
 * Jonas on the code, and Claude's fix. It is one image with a sentence for a name, and nothing
 * in it can be pressed.
 */
export function SharedSessionPicture({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="A shared session: Sam asks for a change, Claude makes it, Jonas comments on a line and Claude fixes it."
      data-slot="shared-session-picture"
      className={cn(styles.window, className)}
    >
      <div className={styles.strip}>
        Retry failed payments
        <span className={styles.people}>
          <Avatar name="Sam Okafor" presence={1} decorative />
          <Avatar name="Maya Lindqvist" presence={2} decorative />
          <Avatar name="Jonas Weber" presence={4} decorative />
        </span>
      </div>
      <div className={styles.thread}>
        <div className={styles.said}>
          <Avatar name="Sam Okafor" presence={1} decorative />
          <p className={styles.who}>
            Sam <span className={styles.quiet}>10:02</span>
          </p>
          <p className={styles.bubble}>
            When a card payment fails with a temporary error, retry it before telling the customer.
          </p>
        </div>
        <div className={styles.said}>
          <span className={styles.agent}>
            <AgentMark name="Claude" />
            <Avatar name="Sam Okafor" presence={1} size="sm" decorative className={cn(styles.of)} />
          </span>
          <p className={styles.worked}>
            <Icon icon={Submenu} size={14} />
            Worked 2m 14s · 9 steps · 3 files <span className={styles.added}>+108</span>
            <span className={styles.removed}>−4</span>
          </p>
          <p className={styles.words}>
            Failed card payments now retry three times. Declined cards stop at once.
          </p>
        </div>
        <div className={styles.file}>
          <p className={styles.path}>src/payments/retry.ts</p>
          <pre className={styles.code}>
            <span>7 + for (const delay of DELAYS) {"{"}</span>
            <span>8 + {"  "}const key = crypto.randomUUID();</span>
          </pre>
          <div className={cn(styles.said, styles.comment)}>
            <Avatar name="Jonas Weber" presence={4} size="sm" decorative />
            <p className={styles.who}>Jonas</p>
            <p className={styles.words}>
              A new key each time could charge someone twice. Make it once, outside the loop.
            </p>
          </div>
          <p className={styles.fixed}>
            <AgentMark name="Claude" />
            Fixed
            <Icon icon={Check} size={14} />
          </p>
        </div>
        <div className={styles.said}>
          <Avatar name="Jonas Weber" presence={4} decorative />
          <p className={styles.who}>
            Jonas <span className={styles.quiet}>10:46</span>
          </p>
          <p className={styles.bubble}>Looks good to me now.</p>
        </div>
      </div>
    </div>
  );
}
