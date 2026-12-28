import type { ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import styles from "./EmptyState.module.css";

/**
 * The drawings, 200 by 120. Solid is what exists and dashed is what will come. People are
 * circles, agents squares and checkpoints diamonds, as everywhere else. `mark` is the green
 * check or the red dot, which must be true: see `EmptyStateProps`.
 */
export const ILLUSTRATIONS = {
  changes: () => (
    <>
      <rect
        x="66"
        y="18"
        width="84"
        height="72"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <rect x="50" y="28" width="84" height="74" rx="7" className={cn(styles.paper, styles.line)} />
      <rect x="60" y="40" width="34" height="5" rx="2.5" className={styles.dark} />
      <rect x="60" y="54" width="54" height="5" rx="2.5" className={styles.bar} />
      <rect x="60" y="66" width="42" height="5" rx="2.5" className={styles.bar} />
      <rect x="51" y="76" width="82" height="13" className={styles.tint} />
      <rect x="68" y="80" width="38" height="5" rx="2.5" className={styles.accent} />
      <path d="M58 82.5H63M60.5 80V85" strokeWidth="1.75" className={styles.accentLine} />
    </>
  ),
  worklog: () => (
    <>
      <path d="M64 20V88" className={styles.line} />
      <path d="M64 88V106" className={cn(styles.line, styles.dashed)} />
      <circle cx="64" cy="28" r="5" className={styles.dark} />
      <rect x="78" y="25" width="62" height="5" rx="2.5" className={styles.bar} />
      <circle cx="64" cy="52" r="5" className={styles.dark} />
      <rect x="78" y="49" width="44" height="5" rx="2.5" className={styles.bar} />
      <circle cx="64" cy="76" r="9" className={styles.tint} />
      <circle cx="64" cy="76" r="5" className={styles.accent} />
      <rect x="78" y="73" width="54" height="5" rx="2.5" className={styles.dark} />
      <circle cx="64" cy="102" r="4.5" className={cn(styles.paper, styles.line, styles.dashed)} />
      <rect x="78" y="98" width="40" height="8" rx="4" className={cn(styles.line, styles.dashed)} />
    </>
  ),
  tests: () => (
    <>
      <rect
        x="48"
        y="18"
        width="104"
        height="86"
        rx="7"
        className={cn(styles.paper, styles.line)}
      />
      <circle
        cx="66"
        cy="36"
        r="7"
        strokeWidth="1.5"
        className={cn(styles.paper, styles.accentLine)}
      />
      <rect x="82" y="33.5" width="50" height="5" rx="2.5" className={styles.dark} />
      <circle cx="66" cy="61" r="7" className={cn(styles.paper, styles.line, styles.dashed)} />
      <rect x="82" y="58.5" width="38" height="5" rx="2.5" className={styles.bar} />
      <circle cx="66" cy="86" r="7" className={cn(styles.paper, styles.line, styles.dashed)} />
      <rect x="82" y="83.5" width="46" height="5" rx="2.5" className={styles.bar} />
      <path d="M48.5 48.5H151.5M48.5 73.5H151.5" className={styles.faintLine} />
    </>
  ),
  comments: () => (
    <>
      <path
        d="M52 24h70a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H72l-10 9v-9H52a8 8 0 0 1-8-8V32a8 8 0 0 1 8-8Z"
        className={cn(styles.paper, styles.line)}
      />
      <rect x="56" y="37" width="46" height="5" rx="2.5" className={styles.dark} />
      <rect x="56" y="49" width="30" height="5" rx="2.5" className={styles.bar} />
      <path
        d="M98 60h50a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8h-5v9l-10-9H98a8 8 0 0 1-8-8V68a8 8 0 0 1 8-8Z"
        className={cn(styles.paper, styles.line, styles.dashed)}
      />
      <circle cx="112" cy="77" r="2.5" className={styles.solid} />
      <circle cx="123" cy="77" r="2.5" className={styles.accent} />
      <circle cx="134" cy="77" r="2.5" className={styles.solid} />
    </>
  ),
  review: () => (
    <>
      <rect x="58" y="16" width="84" height="88" rx="7" className={cn(styles.paper, styles.line)} />
      <rect x="70" y="30" width="40" height="5" rx="2.5" className={styles.dark} />
      <rect x="70" y="44" width="58" height="5" rx="2.5" className={styles.bar} />
      <rect x="70" y="55" width="48" height="5" rx="2.5" className={styles.bar} />
      <rect x="70" y="66" width="54" height="5" rx="2.5" className={styles.bar} />
      <rect x="70" y="77" width="30" height="5" rx="2.5" className={styles.bar} />
      <circle cx="56" cy="86" r="14" className={cn(styles.soft, styles.line)} />
      <circle cx="56" cy="82.92" r="4.2" className={styles.dark} />
      <path d="M48.72 94.68a7.28 5.88 0 0 1 14.56 0Z" className={styles.dark} />
      <circle cx="146" cy="38" r="14" className={cn(styles.paper, styles.line, styles.dashed)} />
      <path d="M142 38H150M146 34V42" strokeWidth="1.75" className={styles.accentLine} />
    </>
  ),
  inbox: (mark) => (
    <>
      <path d="M50 62L64 28h72l14 34" className={styles.line} />
      <path
        d="M50 62h30c2 0 3 1 4 3 2 6 6 9 16 9s14-3 16-9c1-2 2-3 4-3h30v32a8 8 0 0 1-8 8H58a8 8 0 0 1-8-8Z"
        className={cn(styles.paper, styles.line)}
      />
      <path d="M76 40h48M72 50h56" className={cn(styles.line, styles.dashed)} />
      {mark && (
        <>
          <circle
            cx="148"
            cy="98"
            r="9"
            strokeWidth="2.5"
            className={cn(styles.done, styles.paperLine)}
          />
          <path
            d="M144.5 98L147 100.5L151.5 95.5"
            strokeWidth="1.75"
            className={styles.paperLine}
          />
        </>
      )}
    </>
  ),
  search: () => (
    <>
      <rect x="46" y="22" width="92" height="20" rx="7" className={cn(styles.paper, styles.line)} />
      <rect x="56" y="29.5" width="40" height="5" rx="2.5" className={styles.bar} />
      <rect
        x="46"
        y="50"
        width="92"
        height="20"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <rect
        x="46"
        y="78"
        width="92"
        height="20"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <circle
        cx="122"
        cy="62"
        r="19"
        strokeWidth="2"
        className={cn(styles.paper, styles.darkLine)}
      />
      <path d="M136 76L150 90" strokeWidth="3" className={styles.darkLine} />
      <path d="M116 62h12" strokeWidth="1.75" className={styles.accentLine} />
    </>
  ),
  archive: () => (
    <>
      <rect
        x="66"
        y="14"
        width="68"
        height="38"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <rect
        x="60"
        y="24"
        width="80"
        height="30"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <rect
        x="50"
        y="38"
        width="100"
        height="20"
        rx="6"
        className={cn(styles.paper, styles.line)}
      />
      <path
        d="M56 58h88v36a8 8 0 0 1-8 8H64a8 8 0 0 1-8-8Z"
        className={cn(styles.paper, styles.line)}
      />
      <rect
        x="86"
        y="68"
        width="28"
        height="9"
        rx="4.500"
        className={cn(styles.soft, styles.line)}
      />
    </>
  ),
  people: () => (
    <>
      <path
        d="M100 60L62 38M100 60L140 36M100 60L134 90M100 60L66 88"
        className={cn(styles.line, styles.dashed)}
      />
      <circle cx="62" cy="36" r="12" className={cn(styles.paper, styles.line, styles.dashed)} />
      <circle cx="142" cy="35" r="12" className={cn(styles.paper, styles.line, styles.dashed)} />
      <circle cx="136" cy="92" r="12" className={cn(styles.paper, styles.line, styles.dashed)} />
      <circle cx="64" cy="90" r="12" className={cn(styles.paper, styles.line, styles.dashed)} />
      <circle cx="100" cy="60" r="24" className={styles.tint} />
      <circle cx="100" cy="60" r="17" className={cn(styles.soft, styles.line)} />
      <circle cx="100" cy="56.26" r="5.1" className={styles.dark} />
      <path d="M91.16 70.53999999999999a8.84 7.14 0 0 1 17.68 0Z" className={styles.dark} />
    </>
  ),
  servers: () => (
    <>
      <path
        d="M78 60H100M100 60C112 60 108 30 122 30M100 60H122M100 60C112 60 108 90 122 90"
        className={cn(styles.line, styles.dashed)}
      />
      <rect x="45" y="43" width="34" height="34" rx="6" className={cn(styles.paper, styles.line)} />
      <circle cx="58.5" cy="60" r="1.6" className={styles.dark} />
      <circle cx="65.5" cy="60" r="1.6" className={styles.dark} />
      <rect
        x="122"
        y="18"
        width="34"
        height="24"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <rect
        x="122"
        y="48"
        width="34"
        height="24"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <rect
        x="122"
        y="78"
        width="34"
        height="24"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <path d="M135 60H143M139 56V64" strokeWidth="1.75" className={styles.accentLine} />
    </>
  ),
  usage: () => (
    <>
      <path d="M44 100H156" className={styles.line} />
      <path
        d="M52 100V82a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4V100"
        className={cn(styles.accentLine, styles.tint)}
      />
      <path
        d="M72 100V66a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4V100"
        className={cn(styles.line, styles.dashed)}
      />
      <path
        d="M92 100V76a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4V100"
        className={cn(styles.line, styles.dashed)}
      />
      <path
        d="M112 100V50a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4V100"
        className={cn(styles.line, styles.dashed)}
      />
      <path
        d="M132 100V60a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4V100"
        className={cn(styles.line, styles.dashed)}
      />
      <path d="M44 34H156" className={cn(styles.faintLine, styles.dashed)} />
    </>
  ),
  branch: () => (
    <>
      <path d="M44 82H156" className={styles.line} />
      <path d="M66 82C82 82 78 42 96 42H112" className={styles.accentLine} />
      <path d="M112 42H120C136 42 132 82 146 82" className={cn(styles.line, styles.dashed)} />
      <path d="M56 76L62 82L56 88L50 82Z" className={cn(styles.dark, styles.darkLine)} />
      <path d="M100 76L106 82L100 88L94 82Z" className={cn(styles.paper, styles.line)} />
      <path d="M96 35L103 42L96 49L89 42Z" className={cn(styles.accent, styles.accentLine)} />
      <path
        d="M122 35L129 42L122 49L115 42Z"
        className={cn(styles.paper, styles.line, styles.dashed)}
      />
      <path
        d="M148 75L155 82L148 89L141 82Z"
        className={cn(styles.paper, styles.line, styles.dashed)}
      />
    </>
  ),
  offline: (mark) => (
    <>
      <rect x="46" y="54" width="52" height="34" rx="5" className={cn(styles.paper, styles.line)} />
      <path d="M40 92h64l-3 6H43Z" className={cn(styles.paper, styles.line)} />
      <rect x="54" y="63" width="24" height="5" rx="2.5" className={styles.dark} />
      <rect x="54" y="73" width="32" height="5" rx="2.5" className={styles.bar} />
      <path
        d="M128 56a11 11 0 0 1 1-22 15 15 0 0 1 28 5 9 9 0 0 1-1 17Z"
        className={cn(styles.paper, styles.line, styles.dashed)}
      />
      <path d="M104 70C116 70 116 64 120 60" className={cn(styles.line, styles.dashed)} />
      {mark && (
        <>
          <circle cx="108" cy="48" r="4" className={styles.lost} />
        </>
      )}
    </>
  ),
  folder: () => (
    <>
      <rect
        x="70"
        y="18"
        width="60"
        height="40"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <path
        d="M48 44a7 7 0 0 1 7-7h26l9 9h55a7 7 0 0 1 7 7v42a7 7 0 0 1-7 7H55a7 7 0 0 1-7-7Z"
        className={cn(styles.paper, styles.line)}
      />
      <circle
        cx="148"
        cy="96"
        r="9"
        strokeWidth="2.5"
        className={cn(styles.accent, styles.paperLine)}
      />
      <path d="M144.5 96H151.5M148 92.5V99.5" strokeWidth="1.75" className={styles.paperLine} />
    </>
  ),
  brief: () => (
    <>
      <rect
        x="68"
        y="14"
        width="80"
        height="80"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <rect x="54" y="24" width="80" height="80" rx="7" className={cn(styles.paper, styles.line)} />
      <circle
        cx="68"
        cy="42"
        r="4.5"
        strokeWidth="1.5"
        className={cn(styles.paper, styles.accentLine)}
      />
      <rect x="80" y="39.5" width="42" height="5" rx="2.5" className={styles.dark} />
      <circle cx="68" cy="60" r="4.5" className={cn(styles.paper, styles.line, styles.dashed)} />
      <rect x="80" y="57.5" width="34" height="5" rx="2.5" className={styles.bar} />
      <circle cx="68" cy="78" r="4.5" className={cn(styles.paper, styles.line, styles.dashed)} />
      <rect x="80" y="75.5" width="38" height="5" rx="2.5" className={styles.bar} />
      <rect x="64" y="92" width="26" height="5" rx="2.5" className={styles.bar} />
    </>
  ),
  clear: (mark) => (
    <>
      <rect x="62" y="16" width="76" height="88" rx="7" className={cn(styles.paper, styles.line)} />
      <rect x="74" y="32" width="36" height="5" rx="2.5" className={styles.dark} />
      <rect x="74" y="46" width="50" height="5" rx="2.5" className={styles.bar} />
      <rect x="74" y="57" width="42" height="5" rx="2.5" className={styles.bar} />
      <rect x="74" y="68" width="48" height="5" rx="2.5" className={styles.bar} />
      <rect x="74" y="79" width="28" height="5" rx="2.5" className={styles.bar} />
      <rect x="46" y="64" width="28" height="28" rx="6" className={cn(styles.paper, styles.line)} />
      <circle cx="56.5" cy="78" r="1.6" className={styles.dark} />
      <circle cx="63.5" cy="78" r="1.6" className={styles.dark} />
      {mark && (
        <>
          <circle
            cx="138"
            cy="92"
            r="9"
            strokeWidth="2.5"
            className={cn(styles.done, styles.paperLine)}
          />
          <path d="M134.5 92L137 94.5L141.5 89.5" strokeWidth="1.75" className={styles.paperLine} />
        </>
      )}
    </>
  ),
  rules: () => (
    <>
      <path
        d="M100 14l34 12v28c0 24-15 40-34 50-19-10-34-26-34-50V26Z"
        className={cn(styles.paper, styles.line)}
      />
      <rect x="84" y="40" width="32" height="5" rx="2.5" className={styles.dark} />
      <rect
        x="80"
        y="53"
        width="40"
        height="9"
        rx="4.5"
        className={cn(styles.line, styles.dashed)}
      />
      <rect
        x="84"
        y="69"
        width="32"
        height="9"
        rx="4.5"
        className={cn(styles.line, styles.dashed)}
      />
      <circle
        cx="134"
        cy="92"
        r="9"
        strokeWidth="2.5"
        className={cn(styles.accent, styles.paperLine)}
      />
      <path d="M130.5 92H137.5M134 88.5V95.5" strokeWidth="1.75" className={styles.paperLine} />
    </>
  ),
  report: (mark) => (
    <>
      <rect x="52" y="20" width="96" height="82" rx="7" className={cn(styles.paper, styles.line)} />
      <rect x="64" y="33" width="34" height="5" rx="2.5" className={styles.dark} />
      <path d="M62 66h20l6-13 10 24 7-15 4 4h29" strokeWidth="1.5" className={styles.line} />
      <rect x="64" y="87" width="52" height="5" rx="2.5" className={styles.bar} />
      {mark && (
        <>
          <circle
            cx="146"
            cy="24"
            r="9"
            strokeWidth="2.5"
            className={cn(styles.done, styles.paperLine)}
          />
          <path d="M142.5 24L145 26.5L149.5 21.5" strokeWidth="1.75" className={styles.paperLine} />
        </>
      )}
    </>
  ),
  session: () => (
    <>
      <rect
        x="60"
        y="14"
        width="80"
        height="30"
        rx="7"
        className={cn(styles.line, styles.dashed)}
      />
      <rect
        x="44"
        y="48"
        width="112"
        height="50"
        rx="7"
        className={cn(styles.paper, styles.line)}
      />
      <rect x="56" y="60" width="58" height="5" rx="2.5" className={styles.bar} />
      <path d="M56.5 84H63.5M60 80.5V87.5" strokeWidth="1.75" className={styles.darkLine} />
      <circle cx="140" cy="83" r="8" className={styles.accent} />
      <path
        d="M140 87v-8M136.500 82.500L140 79l3.500 3.500"
        strokeWidth="1.5"
        className={styles.paperLine}
      />
      <rect x="67" y="20" width="18" height="18" rx="6" className={cn(styles.paper, styles.line)} />
      <circle cx="72.5" cy="29" r="1.6" className={styles.dark} />
      <circle cx="79.5" cy="29" r="1.6" className={styles.dark} />
      <rect x="92" y="26.5" width="30" height="5" rx="2.5" className={styles.bar} />
    </>
  ),
} satisfies Record<string, (mark: boolean) => ReactNode>;

/** What is missing, not the page it is missing from. */
export type EmptyIllustration = keyof typeof ILLUSTRATIONS;
