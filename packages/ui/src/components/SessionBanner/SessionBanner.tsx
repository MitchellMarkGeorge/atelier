import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { Busy, Key, Offline, Problem, TrustAsk, type IconComponent } from "../Icon/icons.ts";
import styles from "./SessionBanner.module.css";

/**
 * `offline`: the computer with the files is away. `stuck`: the session can be read and not gone on
 * with, because of its folder or its agent. `account`: the agent is signed out, or its
 * key was refused. `reconnecting`: the connection is coming back. `trust`: what the viewer can
 * do here.
 */
export type BannerKind = "offline" | "stuck" | "account" | "reconnecting" | "trust";

export interface BannerFact {
  kind: BannerKind;
  /** what is true, then what still works: "Sam’s MacBook is offline. You can read and write." */
  words: ReactNode;
  /** only for someone who can do something about it */
  actions?: ReactNode;
}

const ORDER: readonly BannerKind[] = ["offline", "stuck", "account", "reconnecting", "trust"];
const ICON: Record<BannerKind, IconComponent> = {
  offline: Offline,
  stuck: Problem,
  account: Key,
  reconnecting: Busy,
  trust: TrustAsk,
};

export interface SessionBannerProps {
  /** everything that is true now. Only the most serious one shows */
  facts: readonly BannerFact[];
  /** said once when the computer is back */
  backOnline?: string;
  /** a connection that comes back sooner than this says nothing. In milliseconds */
  reconnectingAfter?: number;
  className?: string;
}

/**
 * One line above the composer, because that is where someone is about to act. It says what is
 * true and what still works. One shows at a time, by how serious it is, and it cannot be
 * dismissed: it leaves by itself when its cause does. Keep it on the page with no facts, so
 * that coming back is announced as going away was.
 */
export function SessionBanner({
  facts,
  backOnline = "Back online",
  reconnectingAfter = 5000,
  className,
}: SessionBannerProps) {
  const reconnecting = facts.some((fact) => fact.kind === "reconnecting");
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (!reconnecting) return undefined;
    const timer = setTimeout(() => setWaited(true), reconnectingAfter);
    return () => {
      clearTimeout(timer);
      setWaited(false);
    };
  }, [reconnecting, reconnectingAfter]);

  const offline = facts.some((fact) => fact.kind === "offline");
  const wasOffline = useRef(false);
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    if (wasOffline.current !== offline) setAnnouncement(offline ? "" : backOnline);
    wasOffline.current = offline;
  }, [offline, backOnline]);

  const shown = ORDER.map((kind) => facts.find((fact) => fact.kind === kind)).find(
    (fact) => fact !== undefined && (fact.kind !== "reconnecting" || waited),
  );
  return (
    <div role="status" data-slot="session-banner" className={cn(styles.region, className)}>
      {shown ? (
        <div data-kind={shown.kind} className={styles.banner}>
          <Icon icon={ICON[shown.kind]} />
          <span className={styles.words}>{shown.words}</span>
          {shown.actions !== undefined && <span className={styles.actions}>{shown.actions}</span>}
        </div>
      ) : (
        <span className={styles.srOnly}>{announcement}</span>
      )}
    </div>
  );
}
