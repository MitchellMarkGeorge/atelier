import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Column } from "../../storybook/layout.tsx";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./Collapsible.tsx";
import styles from "./Collapsible.stories.module.css";

const meta = {
  title: "Layout/Collapsible",
  component: Collapsible,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Column width="card">
        <Story />
      </Column>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Shows and hides detail in place. A Collapsible is one section with its own trigger: a step, a file section in the diff. An Accordion is a set where opening one closes the others. The chevron points right when closed and down when open; it leads in a list and trails in an accordion. Only the height moves, over `duration-quick`.",
      },
    },
  },
} satisfies Meta<typeof Collapsible>;

export default meta;
type Story = StoryObj<typeof meta>;

function FileSection({ defaultOpen }: { defaultOpen?: boolean }) {
  return (
    <Collapsible {...(defaultOpen ? { defaultOpen } : {})}>
      <CollapsibleTrigger>src/cart/CartPage.tsx</CollapsibleTrigger>
      <CollapsibleContent>
        <pre className={styles.code}>
          {"-  if (!items.length) return null;\n+  if (!items.length) return <EmptyCart />;"}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** The chevron points right. */
export const Closed: Story = { render: () => <FileSection /> };

/** The chevron points down. */
export const Open: Story = { render: () => <FileSection defaultOpen /> };

/** Enter or Space opens it, and the button says it is expanded. */
export const Keyboard: Story = {
  render: () => <FileSection />,
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: "src/cart/CartPage.tsx" });
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(trigger).toHaveAttribute("aria-expanded", "true"));
    await expect(trigger).toHaveAttribute("aria-controls");
  },
};

function Rollback() {
  return (
    <Accordion defaultValue={["restores"]}>
      <AccordionItem value="restores">
        <AccordionTrigger>What it restores</AccordionTrigger>
        <AccordionContent>
          Files in the working tree, as they were before Maya’s prompt at 10:13.
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="forgets">
        <AccordionTrigger>What the agent forgets</AccordionTrigger>
        <AccordionContent>Everything it read and did after that prompt.</AccordionContent>
      </AccordionItem>
      <AccordionItem value="cannot">
        <AccordionTrigger>What it cannot undo</AccordionTrigger>
        <AccordionContent>The push to origin at 10:20, and the preview database.</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

/** An accordion: one open at a time, with the chevron at the end. */
export const AccordionOfThree: Story = { render: () => <Rollback /> };

/** Opening another closes the first. */
export const AccordionOpensOneAtATime: Story = {
  render: () => <Rollback />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const first = canvas.getByRole("button", { name: "What it restores" });
    const third = canvas.getByRole("button", { name: "What it cannot undo" });
    await userEvent.click(third);
    await waitFor(() => expect(third).toHaveAttribute("aria-expanded", "true"));
    await waitFor(() => expect(first).toHaveAttribute("aria-expanded", "false"));
  },
};
