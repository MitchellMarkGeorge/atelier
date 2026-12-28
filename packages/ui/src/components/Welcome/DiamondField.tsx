import { useEffect, useRef } from "react";
import { useThemeType } from "../../lib/theme.ts";
import { STEP, diamondWidth } from "./field.ts";
import styles from "./Welcome.module.css";

/** a slow ripple needs no more than this many pictures a second */
const FRAME = 1000 / 30;

function movesLess(): boolean {
  return (
    document.documentElement.dataset["motion"] === "reduce" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * The welcome's background: small diamonds, the shape of a checkpoint, sized by a slow wave
 * like a halftone. It ripples while the window is in front, and is still with reduced motion.
 */
export function DiamondField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useThemeType();

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return undefined;
    const still = movesLess();
    let pointer: { x: number; y: number } | undefined;
    let frame = 0;
    let last = 0;

    const draw = (time: number) => {
      const { clientWidth: width, clientHeight: height } = element;
      const scale = window.devicePixelRatio;
      if (element.width !== width * scale || element.height !== height * scale) {
        element.width = width * scale;
        element.height = height * scale;
      }
      context.setTransform(scale, 0, 0, scale, 0, 0);
      context.clearRect(0, 0, width, height);
      context.fillStyle = getComputedStyle(element).color;
      context.beginPath();
      for (let row = 0; row * STEP <= height + STEP; row += 1) {
        const y = row * STEP;
        // every other row starts half a step in
        for (let x = (row % 2) * (STEP / 2); x <= width + STEP; x += STEP) {
          const half = diamondWidth(x, y, width, height, time / 1000, pointer) / 2;
          if (half < 0.4) continue;
          context.moveTo(x, y - half);
          context.lineTo(x + half, y);
          context.lineTo(x, y + half);
          context.lineTo(x - half, y);
          context.closePath();
        }
      }
      context.fill();
    };
    const tick = (time: number) => {
      if (time - last >= FRAME) {
        last = time;
        draw(time);
      }
      frame = requestAnimationFrame(tick);
    };
    const stop = () => cancelAnimationFrame(frame);
    const start = () => {
      stop();
      if (!still && !document.hidden) frame = requestAnimationFrame(tick);
    };
    const onPointerMove = (event: PointerEvent) => {
      const box = element.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
    };

    draw(0);
    start();
    const observer = new ResizeObserver(() => draw(last));
    observer.observe(element);
    window.addEventListener("blur", stop);
    window.addEventListener("focus", start);
    document.addEventListener("visibilitychange", start);
    if (!still) window.addEventListener("pointermove", onPointerMove);
    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener("blur", stop);
      window.removeEventListener("focus", start);
      document.removeEventListener("visibilitychange", start);
      window.removeEventListener("pointermove", onPointerMove);
    };
    // the colour is read from the theme in force, so a new theme draws it again
  }, [theme]);

  return <canvas ref={canvas} className={styles.field} />;
}
