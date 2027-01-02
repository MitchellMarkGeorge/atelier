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
- **A pane is a surface; a `Sheet` is a component.** The conversation and the panel are panes: `background`, a `border` outline and `radius-xl`, lying on the window `size-pane-gap` apart. `Sheet` is only what slides over the page from an edge.
- **A number that is not a token is the exception.** Where a spec gives one (a badge is 20px tall), it is written once with a comment saying why.

## Motion

Still unless something is happening. A thing moves when that shows where it came from, where it went, or that the agent is at work. Nothing else does: a number that changes just changes, and what other people and the agent write simply appears.

- **Lengths and curves are tokens,** so reduced motion, from the system or pinned, stops all of it. An animation made in JavaScript has to check for that itself.
- **What is on screen when a page opens is just there.** Only a change that happens afterwards moves.
- **CSS first,** on Base UI's own states: `popup.module.css` is how every menu and popover arrives, and a `Fold` is what something that comes and goes by itself is put in. A list whose rows change places uses `useMovingList`, on `@formkit/auto-animate`, because CSS cannot move a row to a new place. `usePresence` keeps something on the page while it leaves. A box that is on two screens is in `PromptComposerTravel` on both.
- **The agent's working outline is the one thing that loops** in a session. In setup, the dashes flow while Atelier looks for an agent.

## A component's folder

```
components/Button/
  Button.tsx          the component
  Button.module.css   its styles
  Button.stories.tsx  one story for each state in its spec
  index.ts            what it exports
```

- **A component that shadcn/ui has starts from shadcn's.** Take its source in the Base UI flavour of the Mira style, keep its parts, props, `data-slot` names and markup, and rewrite its Tailwind classes as the component's CSS Module on the tokens. Nothing of shadcn's is installed, so its later changes are merged by hand. Where Atelier's spec differs (sizes, type, the focus ring, an added variant or prop), the spec wins and a comment says so.
- **The conversation components start the same way,** from shadcn/ui's AI Elements patterns (code block, message scroller, marker, attachment). Where shadcn has no pattern for one, it is built from the ones it has: Terminal and StackTrace are a `CodeBlock`.
- **Behaviour comes from Base UI** (`@base-ui/react`): focus, keyboard, menus, dialogs, tooltips. State is styled from its data attributes (`[data-disabled]`, `[data-invalid]`, `[data-popup-open]`), not from extra classes.
- **Variants use `cva`,** mapping each to a class of the module. The `*Variants` function is exported so another component can borrow the look.
- **`render` draws a component as another element:** `<Button render={<a href="…" />} nativeButton={false}>`.
- **Icons come from `components/Icon/icons.ts`,** under Atelier's names, never from the icon set directly. An icon is a child: `<Button><Icon icon={Check} />Approve once</Button>`. Buttons and badges size their icons themselves.
- **Keys are written as on the Mac** (`⌘K`) and read in words on Linux (`Ctrl+K`). `Kbd` does this.

## Stories

- A story's title is its group in the design system: `Controls/Button`, `Forms/Input`.
- Each state named in the component's spec has its own story. A state the keyboard reaches (focus, an open tooltip) is reached in the story's `play` function, which also checks it.
- Every story is tested in light and in dark and must pass axe at WCAG 2.2 AA.
- The toolbar switches theme, platform, window width and reduced motion.
