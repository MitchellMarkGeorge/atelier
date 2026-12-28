// What the whole-screen stories say. One made-up session, "Empty cart state", at each of its moments.
import type { SidebarProject, SidebarSession } from "../../components/AppSidebar/index.ts";
import type { DiffFileData } from "../../components/DiffView/index.ts";
import type { PlanItem } from "../../components/Plan/index.ts";
import type { TestRunData } from "../../components/TestResults/index.ts";
import type { WorklogTurn } from "../../components/Worklog/index.ts";
import styles from "./screens.module.css";

export const SAM = { name: "Sam Okafor", presence: 1 } as const;
export const MAYA = { name: "Maya Lindqvist", presence: 2 } as const;
export const NOOR = { name: "Noor Haddad", presence: 3 } as const;
export const JONAS = { name: "Jonas Weber", presence: 4 } as const;
const claude = { name: "Claude" };

/** The sidebar, with the session in the state the screen shows it in. */
export function projects(session: Partial<SidebarSession> = {}): SidebarProject[] {
  return [
    {
      id: "storefront",
      name: "acme/storefront",
      sessions: [
        {
          id: "empty-cart",
          title: "Empty cart state",
          agent: claude,
          state: "working",
          time: "now",
          ...session,
        },
        {
          id: "debounce",
          title: "Search: debounce suggestions",
          agent: { name: "Codex" },
          state: "done",
          time: "21m",
          unread: true,
        },
        {
          id: "flaky",
          title: "Fix flaky address test",
          agent: claude,
          state: "paused",
          time: "3h",
        },
        { id: "cdn", title: "Spike: image CDN", agent: claude, state: "idle", time: "2d" },
      ],
    },
    { id: "tokens", name: "acme/design-tokens", sessions: [] },
  ];
}
export const toReview: SidebarSession[] = [
  {
    id: "wishlist",
    title: "Wishlist: share by link",
    owner: JONAS,
    state: "done",
    note: "Jonas asked · 4 files",
    time: "1h",
  },
];
export const sharedWithMe: SidebarSession[] = [
  {
    id: "email",
    title: "Order confirmation email",
    owner: NOOR,
    state: "working",
    time: "4m",
  },
];

export const files: DiffFileData[] = [
  {
    path: "src/cart/CartPage.tsx",
    added: 1,
    removed: 1,
    patch: `diff --git a/src/cart/CartPage.tsx b/src/cart/CartPage.tsx
--- a/src/cart/CartPage.tsx
+++ b/src/cart/CartPage.tsx
@@ -12,4 +12,4 @@
 export function CartPage() {
   const { items } = useCart();
-  if (!items.length) return null;
+  if (!items.length) return <EmptyCart />;
   return (
`,
  },
  {
    path: "src/cart/EmptyCart.tsx",
    status: "new",
    added: 11,
    patch: `diff --git a/src/cart/EmptyCart.tsx b/src/cart/EmptyCart.tsx
new file mode 100644
--- /dev/null
+++ b/src/cart/EmptyCart.tsx
@@ -0,0 +1,11 @@
+import { Illustration } from "../wishlist/Illustration";
+
+export function EmptyCart() {
+  return (
+    <section className="empty-cart" aria-labelledby="empty-cart-title">
+      <Illustration name="basket" />
+      <h2 id="empty-cart-title">Your cart is empty</h2>
+      <a className="button" href="/shop">Continue shopping</a>
+    </section>
+  );
+}
`,
  },
  {
    path: "src/cart/EmptyCart.test.tsx",
    status: "generated",
    added: 74,
    removed: 3,
    note: "Folded, because it was generated.",
  },
];

/** "+86 −4", in the diff's colours. */
export const diffCount = (added: number, removed: number) => (
  <>
    <span className={styles.added}>+{added}</span>{" "}
    <span className={styles.removed}>−{removed}</span>
  </>
);

export const plan: PlanItem[] = [
  { id: "component", text: "Build one empty state and use it in both places", status: "done" },
  { id: "tests", text: "Write tests for the page and the mini-cart", status: "done" },
  { id: "run", text: "Run the cart tests", status: "current" },
];

export const firstTurn: WorklogTurn = {
  id: "1",
  checkpoint: 1,
  prompt: "Build the empty state for the cart page from SHOP-482",
  time: "10:02",
  durationMs: 134_000,
  steps: [
    { id: "s1", kind: "read", verb: "Read", target: "4 files in src/cart, src/wishlist" },
    {
      id: "s2",
      kind: "thought",
      verb: "Thought",
      target: "Reuse Illustration; one component for page and mini-cart",
      meta: "6s",
      prose: true,
      children:
        "The wishlist already has a basket illustration. One component keeps both the same.",
    },
    {
      id: "s3",
      kind: "change",
      verb: "Created",
      target: "src/cart/EmptyCart.tsx",
      meta: diffCount(11, 0),
    },
    {
      id: "s4",
      kind: "change",
      verb: "Edited",
      target: "src/cart/CartPage.tsx",
      meta: diffCount(1, 1),
    },
    { id: "s5", kind: "command", verb: "Ran", target: "pnpm typecheck", meta: "8s" },
  ],
};

const at = (minute: number) => new Date(2026, 5, 9, 10, minute);
export const passedRun: TestRunData = {
  id: "run-1",
  command: "pnpm test --filter cart",
  state: "passed",
  startedAt: at(7),
  durationMs: 12_000,
  exitCode: 0,
  output:
    "✓ src/cart/EmptyCart.test.tsx (6 tests)\n\nTest Files  1 passed (1)\n     Tests  6 passed (6)",
};
export const liveRun: TestRunData = {
  id: "run-1",
  command: "pnpm test --filter cart",
  state: "running",
  startedAt: at(7),
  durationMs: 12_000,
  output: "RUN  src/cart/EmptyCart.test.tsx",
};
