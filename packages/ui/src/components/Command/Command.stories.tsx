import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Icon } from "../Icon/index.ts";
import { Add, File } from "../Icon/icons.ts";
import {
  Command,
  CommandCollection,
  CommandContext,
  CommandEmpty,
  CommandError,
  CommandFooter,
  CommandGroup,
  CommandHint,
  CommandInput,
  CommandItem,
  CommandList,
  CommandLoading,
  CommandShortcut,
  CommandStatus,
} from "./Command.tsx";
import styles from "./Command.stories.module.css";

const meta = {
  title: "Overlays/Command",
  component: Command,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className={styles.frame}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "A searchable list. It is the base of the command palette, the mention menu and the slash-command menu. A 40px search row, then grouped results with small labels: each result has a leading mark, a name, a quiet context and a shortcut. It filters as the person types, the first result is highlighted, arrows move, Enter runs it. Focus stays in the input, and the number of results is read out politely.",
      },
    },
  },
} satisfies Meta<typeof Command>;

export default meta;
type Story = StoryObj<typeof meta>;

interface Result {
  label: string;
  kind: "session" | "file" | "action";
  context?: string;
  keys?: string;
}

// a type, not an interface: Base UI's group shape has an index signature
type ResultGroup = { value: string; items: Result[] };

const GROUPS: ResultGroup[] = [
  {
    value: "Sessions",
    items: [
      { label: "Empty cart state", kind: "session", context: "acme/storefront", keys: "Enter" },
      { label: "Cart: keep items after sign-in", kind: "session", context: "acme/storefront" },
    ],
  },
  {
    value: "Files in this session",
    items: [
      { label: "src/cart/EmptyCart.tsx", kind: "file" },
      { label: "src/cart/CartPage.tsx", kind: "file" },
    ],
  },
  { value: "Actions", items: [{ label: "New session", kind: "action", keys: "⌘N" }] },
];

function Mark({ kind }: { kind: Result["kind"] }) {
  if (kind === "session") return <span className={styles.dot} aria-hidden />;
  return <Icon icon={kind === "file" ? File : Add} />;
}

function Palette({ defaultValue, footer }: { defaultValue?: string; footer?: boolean }) {
  return (
    <Command<Result>
      items={GROUPS}
      itemToStringValue={(item) => item.label}
      {...(defaultValue === undefined ? {} : { defaultValue })}
    >
      <CommandInput aria-label="Search sessions, files and actions" placeholder="Search" />
      <CommandStatus>Results change as you type.</CommandStatus>
      <CommandEmpty>No sessions, files or actions match.</CommandEmpty>
      <CommandList>
        {(group: ResultGroup) => (
          <CommandGroup key={group.value} items={group.items} heading={group.value}>
            <CommandCollection>
              {(item: Result) => (
                <CommandItem key={item.label} value={item}>
                  <Mark kind={item.kind} />
                  {item.label}
                  {item.context !== undefined && <CommandContext>{item.context}</CommandContext>}
                  {item.keys !== undefined && <CommandShortcut>{item.keys}</CommandShortcut>}
                </CommandItem>
              )}
            </CommandCollection>
          </CommandGroup>
        )}
      </CommandList>
      {footer && (
        <CommandFooter>
          <CommandHint keys={["↑", "↓"]}>move</CommandHint>
          <CommandHint keys={["Enter"]}>open</CommandHint>
          <CommandHint keys={["Esc"]}>close</CommandHint>
        </CommandFooter>
      )}
    </Command>
  );
}

/** Before typing: everything, in its groups, with the first result highlighted. */
export const Results: Story = {
  render: () => <Palette footer />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(canvas.getByRole("option", { name: /Empty cart state/ })).toHaveAttribute(
        "data-highlighted",
      ),
    );
  },
};

/** Typing filters the list. Focus stays in the input while arrows move the highlight. */
export const Typing: Story = {
  render: () => <Palette footer />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole("combobox");
    await userEvent.click(input);
    await userEvent.keyboard("cart");
    await waitFor(() =>
      expect(canvas.queryByRole("option", { name: /New session/ })).not.toBeInTheDocument(),
    );
    await expect(canvas.getAllByRole("option")).toHaveLength(4);
    await userEvent.keyboard("{ArrowDown}");
    await expect(input).toHaveFocus();
    await waitFor(() =>
      expect(canvas.getByRole("option", { name: /keep items/ })).toHaveAttribute(
        "data-highlighted",
      ),
    );
  },
};

/** Nothing matches. */
export const Empty: Story = {
  render: () => <Palette defaultValue="wishlsit" />,
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(within(canvasElement).getByText("No sessions, files or actions match.")).toBeVisible(),
    );
  },
};

/** Results on their way: rows stand in for them after 200ms. */
export const Loading: Story = {
  render: () => (
    <Command items={[]} defaultValue="check">
      <CommandInput aria-label="Search sessions, files and actions" />
      <CommandLoading />
      <CommandList />
    </Command>
  ),
};

/** The search itself failed. */
export const Failed: Story = {
  render: () => (
    <Command items={[]} defaultValue="check">
      <CommandInput aria-label="Search sessions, files and actions" />
      <CommandError>Search is not answering. Try again in a moment.</CommandError>
      <CommandList />
    </Command>
  ),
};
