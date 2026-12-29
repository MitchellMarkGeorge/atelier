import { useEffect, useState, type ReactNode } from "react";
import { LazyMotion, MotionConfig, domMax } from "motion/react";
import { Badge } from "../../components/Badge/index.ts";
import { Button } from "../../components/Button/index.ts";
import { ToggleGroup, ToggleGroupItem } from "../../components/ToggleGroup/index.ts";
import styles from "./motion.module.css";

/** What a scene is given. `seconds` turns a length in milliseconds into Motion's, at the stage's speed. */
export interface SceneProps {
  /** how far the scene has gone, from 0 */
  step: number;
  /** false in the left column, where the same scene runs with nothing moving */
  moving: boolean;
  seconds: (ms: number) => number;
}

export interface StageProps {
  /** the last step */
  steps: number;
  /** between steps, in milliseconds */
  every?: number;
  verdict: "Use it" | "Maybe" | "Leave it out";
  /** what it is made with */
  made: string;
  /** why, in a sentence or two */
  why: string;
  scene: (props: SceneProps) => ReactNode;
}

const VERDICT = { "Use it": "success", Maybe: "warning", "Leave it out": "secondary" } as const;
const SLOW = 5;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const system = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const read = () => setReduced(system.matches || root.dataset.motion === "reduce");
    read();
    system.addEventListener("change", read);
    const watcher = new MutationObserver(read);
    watcher.observe(root, { attributes: true, attributeFilter: ["data-motion"] });
    return () => {
      system.removeEventListener("change", read);
      watcher.disconnect();
    };
  }, []);
  return reduced;
}

/**
 * One motion, beside the same thing without it. Both columns are the same scene on the same
 * clock, so what differs is only the motion. It can be played again, and slowed down to look.
 */
export function Stage({ steps, every = 900, verdict, made, why, scene }: StageProps) {
  const [run, setRun] = useState(0);
  const [step, setStep] = useState(0);
  const [slow, setSlow] = useState(false);
  const reduced = useReducedMotion();
  const pace = slow ? SLOW : 1;

  useEffect(() => {
    if (run === 0) return undefined;
    setStep(0);
    const timers = Array.from({ length: steps }, (_, index) =>
      setTimeout(() => setStep(index + 1), 400 + index * every * (slow ? 2.5 : 1)),
    );
    return () => timers.forEach(clearTimeout);
    // a change of speed is for the next run
    // oxlint-disable-next-line react/exhaustive-deps
  }, [run]);

  const column = (moving: boolean) => {
    const factor = moving && !reduced ? pace : 0;
    const seconds = (ms: number) => (ms * factor) / 1000;
    const tokens: Record<string, string> = {
      "--duration-instant": `${100 * factor}ms`,
      "--duration-quick": `${150 * factor}ms`,
      "--duration-settle": `${200 * factor}ms`,
      "--pace": String(factor),
    };
    return (
      <section aria-label={moving ? "With motion" : "Today"} className={styles.column}>
        <h2 className={styles.label}>{moving ? "With motion" : "Today"}</h2>
        <div className={styles.scene} style={tokens}>
          <MotionConfig transition={{ duration: seconds(200), ease: [0, 0, 0.2, 1] }}>
            {scene({ step, moving, seconds })}
          </MotionConfig>
        </div>
      </section>
    );
  };

  return (
    <LazyMotion features={domMax} strict>
      <div className={styles.stage} data-step={step} data-done={step === steps || undefined}>
        <div className={styles.bar}>
          <Badge variant={VERDICT[verdict]}>{verdict}</Badge>
          <span className={styles.made}>{made}</span>
          <span className={styles.spacer} />
          <ToggleGroup
            aria-label="Speed"
            value={slow ? "slow" : "normal"}
            onValueChange={(value) => setSlow(value === "slow")}
          >
            <ToggleGroupItem value="normal">Normal</ToggleGroupItem>
            <ToggleGroupItem value="slow">Slow</ToggleGroupItem>
          </ToggleGroup>
          <Button size="sm" variant="outline" onClick={() => setRun(run + 1)}>
            {run === 0 ? "Play" : "Play again"}
          </Button>
        </div>
        <p className={styles.why}>{why}</p>
        <div className={styles.columns}>
          {column(false)}
          {column(true)}
        </div>
      </div>
    </LazyMotion>
  );
}
