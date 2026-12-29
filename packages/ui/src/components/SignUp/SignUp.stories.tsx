import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { EnterEmailCode, FinishInBrowser, SignUp, SignUpWithEmail } from "./SignUp.tsx";

const meta = {
  title: "Onboarding/SignUp",
  component: SignUp,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "An account, between the welcome and your agents. It is offered and never required: every screen of it can be skipped or left, and the first one says what an account adds and that everything else works without one. GitHub and Google open in the browser, where the app is opened again by itself. An email address gets a code, and there is no password. The same screens sign up and sign in.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ height: 720 }}>
        <Story />
      </div>
    ),
  ],
  args: { onService: fn(), onEmail: fn(), onSkip: fn(), onBack: fn() },
} satisfies Meta<typeof SignUp>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The three ways to have an account, and Skip for now. */
export const Offered: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Sign up or log in");
    await userEvent.click(canvas.getByRole("button", { name: "Continue with GitHub" }));
    await expect(args.onService).toHaveBeenLastCalledWith("github");
    await userEvent.click(canvas.getByRole("button", { name: "Continue with Google" }));
    await expect(args.onService).toHaveBeenLastCalledWith("google");
    await userEvent.click(canvas.getByRole("button", { name: "Continue with email" }));
    await expect(args.onEmail).toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Skip for now" }));
    await expect(args.onSkip).toHaveBeenCalled();
  },
};

/** The browser did not open. */
export const BrowserDidNotOpen: Story = {
  args: { error: "Your browser did not open. Try again, or continue with email." },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("alert")).toHaveTextContent("did not open");
  },
};

const openAgain = fn();
const useCode = fn();
/** Waiting for the browser, with a code as the other way back. */
export const FinishingInTheBrowser: Story = {
  render: ({ onSkip, onBack }) => (
    <FinishInBrowser
      service="github"
      onOpenAgain={openAgain}
      onCode={useCode}
      {...(onSkip ? { onSkip } : {})}
      {...(onBack ? { onBack } : {})}
    />
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("Waiting for GitHub");
    await userEvent.click(canvas.getByRole("button", { name: "Open the browser again" }));
    await expect(openAgain).toHaveBeenCalled();
    const use = canvas.getByRole("button", { name: "Use code" });
    await expect(use).toBeDisabled();
    await userEvent.type(canvas.getByRole("textbox"), " 7KQ2-M9XD {Enter}");
    await expect(useCode).toHaveBeenCalledWith("7KQ2-M9XD");
    await userEvent.click(canvas.getByRole("button", { name: "Skip for now" }));
    await expect(args.onSkip).toHaveBeenCalled();
  },
};

/** The pasted code is not the right one. */
export const BrowserCodeNotTaken: Story = {
  render: () => (
    <FinishInBrowser
      service="google"
      onBack={fn()}
      error="This code did not work. Copy it again from the browser."
    />
  ),
  play: async ({ canvasElement }) => {
    const field = within(canvasElement).getByRole("textbox");
    await expect(field).toBeInvalid();
    await expect(field).toHaveAccessibleDescription(/did not work/);
  },
};

const send = fn();
/** An email address, for a code. */
export const WithEmail: Story = {
  render: () => <SignUpWithEmail onSubmit={send} onBack={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("textbox", { name: "Email" });
    await expect(field).toHaveFocus();
    await userEvent.keyboard("sam@acme.example{Enter}");
    await expect(send).toHaveBeenCalledWith("sam@acme.example");
  },
};

/** The code could not be sent. */
export const EmailNotSent: Story = {
  render: () => (
    <SignUpWithEmail
      onBack={fn()}
      error="The code could not be sent. Check that you are online, then try again."
    />
  ),
};

const submit = fn();
/** The code from the email. */
export const EmailCode: Story = {
  render: () => <EnterEmailCode email="sam@acme.example" onSubmit={submit} onBack={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("textbox", { name: "Code" });
    await expect(field).toHaveFocus();
    await userEvent.keyboard("482 913{Enter}");
    await expect(submit).toHaveBeenCalledWith("482913");
  },
};

/** The code is being looked at. */
export const CheckingTheCode: Story = {
  render: () => <EnterEmailCode email="sam@acme.example" checking onBack={fn()} />,
};

/** The code is wrong, or too old. */
export const CodeNotTaken: Story = {
  render: () => (
    <EnterEmailCode
      email="sam@acme.example"
      onBack={fn()}
      error="This code is wrong or too old. Check it, or send another."
    />
  ),
};

/** A second code has gone out, and the first stops working. */
export const AnotherCodeSent: Story = {
  render: () => <EnterEmailCode email="sam@acme.example" sentAgain onBack={fn()} />,
};

/** In a narrow window the picture goes. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div style={{ width: 480, height: "100%" }}>
        <Story />
      </div>
    ),
  ],
};
