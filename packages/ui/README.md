# @atelier/ui

Atelier's design system as React components. Storybook (`apps/storybook`) shows every component in every state; run it with `pnpm storybook`.

Components take plain data as props. They know nothing about a runner or a server, and this package depends on no other Atelier package.

## Using it

An app loads the styles once, before its own, and sets the platform at its root:

```tsx
import "@atelier/ui/styles.css";
import { PlatformProvider, TooltipProvider } from "@atelier/ui";
```

`styles.css` brings the layer order, the three typefaces, the tokens and the reset.

## Styles

- **`src/styles/tokens.css` holds every token** as a custom property: Tailwind's colours in oklch, then what each is for in light and in dark, then type, spacing, corners, shadows, sizes and motion. It is written by hand. Add a token there, never a raw value in a component.
- **Light is the default theme.** Dark follows the system, or `data-theme="dark"` on `<html>`. `data-motion="reduce"` does what the system's reduced motion setting does.
- **`src/styles/reset.css` is the global reset.** It also paints the page, sets the one 13px text size and draws the focus ring: 2px of `ring`, 2px away, on everything that takes keyboard focus. A component does not remove it.
- **Styles are CSS Modules.** Each `*.module.css` puts its rules in `@layer components { … }`, so an app's plain class beats a component's whatever order the stylesheets load in. A component that restyles a part of another component puts those rules in `@layer overrides`. The order is in `src/styles/layers.css`.
- **A number that is not a token is the exception.** Where a spec gives one (a badge is 20px tall), it is written once with a comment saying why.

## A component's folder

```
components/Button/
  Button.tsx          the component
  Button.module.css   its styles
  Button.stories.tsx  one story for each state in its spec
  index.ts            what it exports
```

- **Behaviour comes from Base UI** (`@base-ui/react`): focus, keyboard, menus, dialogs, tooltips. State is styled from its data attributes (`[data-disabled]`, `[data-invalid]`, `[data-popup-open]`), not from extra classes.
- **Variants use `cva`,** mapping each to a class of the module. The `*Variants` function is exported so another component can borrow the look.
- **`render` draws a component as another element:** `<Button render={<a href="…" />} nativeButton={false}>`.
- **Icons come from `components/Icon/icons.ts`,** under Atelier's names, never from the icon set directly.
- **Keys are written as on the Mac** (`⌘K`) and read in words on Linux (`Ctrl+K`). `Kbd`, and the `keys` prop of a button or tooltip, do this.

## Stories

- A story's title is its group in the design system: `Controls/Button`, `Forms/Input`.
- Each state named in the component's spec has its own story. A state the keyboard reaches (focus, an open tooltip) is reached in the story's `play` function, which also checks it.
- Every story is tested in light and in dark and must pass axe at WCAG 2.2 AA.
- The toolbar switches theme, platform, window width and reduced motion.
