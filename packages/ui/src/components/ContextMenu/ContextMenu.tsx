import { ContextMenu as ContextMenuPrimitive } from "@base-ui/react/context-menu";
import { mergeClassName } from "../../lib/cn.ts";
import { menuStyles } from "../DropdownMenu/index.ts";

/**
 * The menu a right-click opens, or Shift+F10 on what has focus. It looks and behaves like a
 * `DropdownMenu` and takes the same items (`DropdownMenuItem`, `DropdownMenuSeparator`).
 * Everything in it must also be reachable another way: a right-click is a shortcut, never the
 * only route.
 */
export function ContextMenu(props: ContextMenuPrimitive.Root.Props) {
  return <ContextMenuPrimitive.Root data-slot="context-menu" {...props} />;
}

/** What is right-clicked. Pass `render` to make it the element itself, not a wrapper. */
export function ContextMenuTrigger(props: ContextMenuPrimitive.Trigger.Props) {
  return <ContextMenuPrimitive.Trigger data-slot="context-menu-trigger" {...props} />;
}

export function ContextMenuContent({ className, ...props }: ContextMenuPrimitive.Popup.Props) {
  return (
    <ContextMenuPrimitive.Portal>
      <ContextMenuPrimitive.Positioner className={menuStyles.positioner}>
        <ContextMenuPrimitive.Popup
          data-slot="context-menu-content"
          className={mergeClassName(menuStyles.content, className)}
          {...props}
        />
      </ContextMenuPrimitive.Positioner>
    </ContextMenuPrimitive.Portal>
  );
}
