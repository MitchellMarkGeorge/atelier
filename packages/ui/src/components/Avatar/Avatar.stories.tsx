import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { Row } from "../../storybook/layout.tsx";
import { Avatar } from "./Avatar.tsx";

const meta = {
  title: "Thread/Avatar",
  component: Avatar,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "A person, as a circle with their initials. People are circles and agents are squares. Each person in a session takes one of six presence colours, which appears only on the avatar: names are always ink.",
      },
    },
  },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One person. */
export const Default: Story = {
  args: { name: "Maya Lindqvist", presence: 2 },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("img", { name: "Maya Lindqvist" }),
    ).toHaveTextContent("ML");
  },
};

/** The six presence colours, and grey for someone with no place in the session. */
export const Presence: Story = {
  args: { name: "Maya Lindqvist" },
  render: () => (
    <Row>
      <Avatar name="Sam Okafor" presence={1} />
      <Avatar name="Maya Lindqvist" presence={2} />
      <Avatar name="Noor Haddad" presence={3} />
      <Avatar name="Jonas Weber" presence={4} />
      <Avatar name="Ines Duarte" presence={5} />
      <Avatar name="Kofi Mensah" presence={6} />
      <Avatar name="Guest" />
    </Row>
  ),
};

/** Small, default and large. */
export const Sizes: Story = {
  args: { name: "Maya Lindqvist" },
  render: () => (
    <Row>
      <Avatar name="Maya Lindqvist" presence={2} size="sm" />
      <Avatar name="Maya Lindqvist" presence={2} />
      <Avatar name="Maya Lindqvist" presence={2} size="lg" />
    </Row>
  ),
};
