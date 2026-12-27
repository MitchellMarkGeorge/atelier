import type { ReactNode } from "react";
import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { Button } from "../Button/index.ts";
import styles from "./Toast.module.css";

// how long a toast stays: long enough to reach its action when it has one
const TIMEOUT = 4000;
const TIMEOUT_WITH_ACTION = 8000;

const toastManager = ToastPrimitive.createToastManager();
// what goes before each toast's words, by the toast's id, until it closes
const leadings = new Map<string, ReactNode>();

export interface ToastOptions {
  /** an icon or an avatar before the words */
  leading?: ReactNode;
  /** the one thing that can be done from the toast, usually Undo */
  action?: { label: string; onClick: () => void };
}

/**
 * Shows a brief confirmation that something the person just did has worked: `toast("Copied")`.
 * One line. Only for confirmations, never for an error, a state or anything that must be acted
 * on, and never the only copy of a piece of information, because it goes away by itself.
 */
export function toast(message: string, options: ToastOptions = {}): string {
  const { leading, action } = options;
  const id: string = toastManager.add({
    title: message,
    timeout: action ? TIMEOUT_WITH_ACTION : TIMEOUT,
    priority: "low",
    onRemove: () => {
      leadings.delete(id);
    },
    ...(action ? { actionProps: { children: action.label, onClick: action.onClick } } : {}),
  });
  if (leading !== undefined) leadings.set(id, leading);
  return id;
}

/**
 * Where toasts appear: the bottom right, up to three at a time. An app has one at its root.
 * A toast waits while it is pointed at or has focus, and never takes focus.
 */
export function Toaster() {
  return (
    <ToastPrimitive.Provider toastManager={toastManager} limit={3}>
      <ToastPrimitive.Portal>
        <ToastPrimitive.Viewport data-slot="toaster" className={styles.viewport}>
          <Toasts />
        </ToastPrimitive.Viewport>
      </ToastPrimitive.Portal>
    </ToastPrimitive.Provider>
  );
}

function Toasts() {
  const { toasts } = ToastPrimitive.useToastManager();
  return toasts.map((item) => {
    const leading = leadings.get(item.id);
    return (
      <ToastPrimitive.Root key={item.id} toast={item} data-slot="toast" className={styles.toast}>
        <ToastPrimitive.Content className={styles.content}>
          {leading !== undefined && <span className={styles.leading}>{leading}</span>}
          <ToastPrimitive.Title className={styles.title} />
          <ToastPrimitive.Action
            className={styles.action}
            render={<Button variant="ghost" size="sm" />}
          />
        </ToastPrimitive.Content>
      </ToastPrimitive.Root>
    );
  });
}
