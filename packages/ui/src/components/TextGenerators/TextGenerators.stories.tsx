import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import {
  AddTextGenerator,
  RemoveTextGenerator,
  TextGeneratorList,
  type AddTextGeneratorProps,
  type GeneratorTest,
  type TextGenerator,
} from "./TextGenerators.tsx";

const router: TextGenerator = {
  id: "openrouter",
  name: "OpenRouter",
  keyEnds: "7Kd2",
  on: true,
  state: { kind: "works" },
};
const local: TextGenerator = {
  id: "local",
  name: "On this Mac",
  address: "http://localhost:11434/v1",
  on: true,
  state: { kind: "works" },
};

const meta = {
  title: "Settings/TextGenerators",
  component: TextGeneratorList,
  tags: ["autodocs"],
  parameters: {
    docs: {
      description: {
        component:
          "Services that write titles, branch names and commit messages in the agent’s place, listed on the Agent and account page under “Text generators, for titles and commit messages”. One is tested before it can be turned on, and the dialog says what the service will receive. When none works the agent writes, so nothing here can stop a session.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 620 }}>
        <Story />
      </div>
    ),
  ],
  args: {
    agent: "Claude",
    generators: [router, local],
    onTest: fn(),
    onEnabledChange: fn(),
    onReplaceKey: fn(),
    onChooseModel: fn(),
    onRemove: fn(),
    onAdd: fn(),
  },
} satisfies Meta<typeof TextGeneratorList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A service with a key, and an address on this computer. */
export const Working: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Test: OpenRouter" }));
    await expect(args.onTest).toHaveBeenCalledWith("openrouter");
    await userEvent.click(canvas.getByRole("switch", { name: "On this Mac" }));
    await expect(args.onEnabledChange).toHaveBeenCalledWith("local", false);
    await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
    await userEvent.click(canvas.getByRole("button", { name: "More for OpenRouter" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Remove…" }));
    await expect(args.onRemove).toHaveBeenCalledWith("openrouter");
  },
};

/** None yet: the agent writes. */
export const None: Story = { args: { generators: [] } };

export const Testing: Story = {
  args: { generators: [{ ...router, state: { kind: "testing" } }] },
};

/** Just tested: how long it took. */
export const JustTested: Story = {
  args: { generators: [{ ...router, state: { kind: "works", took: "0.6s" } }] },
};

export const KeyRejected: Story = {
  args: { generators: [{ ...router, state: { kind: "rejected" } }] },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("status")).toHaveTextContent("Claude writes titles");
    await userEvent.click(canvas.getByRole("button", { name: "Replace key: OpenRouter" }));
    await expect(args.onReplaceKey).toHaveBeenCalledWith("openrouter");
  },
};

export const NotReachable: Story = {
  args: { generators: [{ ...local, state: { kind: "not-reachable" } }] },
};

export const OutOfCredit: Story = {
  args: { generators: [{ ...router, state: { kind: "no-credit" } }] },
};

/** The service no longer has the model that was chosen. */
export const ModelGone: Story = {
  args: { generators: [{ ...router, state: { kind: "model-gone", model: "gpt-oss-20b" } }] },
};

/** Off: its key stays. */
export const TurnedOff: Story = {
  args: { generators: [{ ...router, on: false }] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("switch", { name: "OpenRouter" })).not.toBeChecked();
    await expect(canvas.queryByRole("button", { name: /^Test/ })).toBeNull();
  },
};

const services = [
  { id: "anthropic", name: "Anthropic" },
  { id: "openai", name: "OpenAI" },
  { id: "openrouter", name: "OpenRouter" },
];
const models = ["gpt-oss-20b", "gpt-oss-120b", "llama-3.2-3b", "mistral-small", "qwen-3-8b"];
const add = fn();

/** Answers at once, as the runner would after a moment. */
function Adding(props: Partial<AddTextGeneratorProps>) {
  const [listed, setListed] = useState<readonly string[]>([]);
  const [test, setTest] = useState<GeneratorTest>();
  return (
    <AddTextGenerator
      open
      services={services}
      models={listed}
      defaultDraft={{ service: "openrouter" }}
      onRefresh={() => setListed(models)}
      onTest={() => setTest({ kind: "works", took: "0.6s" })}
      onAdd={add}
      {...(test === undefined ? {} : { test })}
      {...props}
    />
  );
}

/** With a key: the list of models, one of them, a test, and then it can be turned on. */
export const AddingWithAKey: Story = {
  render: () => <Adding />,
  play: async () => {
    const dialog = within(await screen.findByRole("dialog", { name: "Add a text generator" }));
    const turnOn = dialog.getByRole("button", { name: "Turn it on" });
    await expect(dialog.getByRole("heading", { name: "What OpenRouter receives" })).toBeVisible();
    await expect(turnOn).toBeDisabled();
    const key = dialog.getByLabelText("API key", { selector: "input" });
    await userEvent.type(key, "sk-or-7Kd2");
    await userEvent.click(dialog.getByRole("button", { name: "Get the list" }));
    await userEvent.click(dialog.getByRole("button", { name: "Model: Choose a model" }));
    await userEvent.type(await screen.findByRole("combobox", { name: "Find a model" }), "20b");
    await userEvent.click(await screen.findByRole("option", { name: /gpt-oss-20b/ }));
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    await userEvent.click(dialog.getByRole("button", { name: "Test" }));
    await expect(dialog.getByRole("status")).toHaveTextContent("Works · 0.6s");
    await waitFor(() => expect(turnOn).toBeEnabled());
    // a test is only for what was tested
    await userEvent.type(key, "x");
    await expect(turnOn).toBeDisabled();
    await userEvent.type(key, "{Backspace}");
    await userEvent.click(turnOn);
    await expect(add).toHaveBeenCalledWith({
      service: "openrouter",
      address: "",
      key: "sk-or-7Kd2",
      model: "gpt-oss-20b",
    });
  },
};

/** By its address, on this computer: nothing leaves it, and it needs no key. */
export const AddingByItsAddress: Story = {
  render: () => <Adding defaultDraft={{ service: "address" }} />,
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"));
    const address = dialog.getByRole("textbox", { name: "Address" });
    await expect(dialog.getByRole("heading", { name: "What this address receives" })).toBeVisible();
    await userEvent.type(address, "https://llm.acme.example/v1");
    await expect(
      dialog.getByRole("heading", { name: "What llm.acme.example receives" }),
    ).toBeVisible();
    await userEvent.clear(address);
    await userEvent.type(address, "http://localhost:11434/v1");
    await expect(
      dialog.getByRole("heading", { name: "Nothing leaves this computer" }),
    ).toBeVisible();
  },
};

const filled = { service: "openrouter", key: "sk-or-7Kd2", model: "gpt-oss-20b" };

/** The list was refreshed, and the test is under way. */
export const AddingAndTesting: Story = {
  render: () => (
    <AddTextGenerator
      open
      services={services}
      models={models}
      modelsNote="41 models, up to date. OpenRouter added 3 since 12 December."
      defaultDraft={filled}
      test={{ kind: "testing" }}
    />
  ),
};

/** The test did not work, so it cannot be turned on. */
export const TestFailed: Story = {
  render: () => (
    <AddTextGenerator
      open
      services={services}
      models={models}
      defaultDraft={filled}
      test={{ kind: "failed", says: "OpenRouter says this key is not valid." }}
    />
  ),
  play: async () => {
    const dialog = within(await screen.findByRole("dialog"));
    await expect(dialog.getByRole("button", { name: "Turn it on" })).toBeDisabled();
  },
};

const remove = fn();
export const Removing: Story = {
  render: () => <RemoveTextGenerator open name="OpenRouter" agent="Claude" onRemove={remove} />,
  play: async () => {
    const dialog = within(await screen.findByRole("alertdialog", { name: "Remove OpenRouter?" }));
    await userEvent.click(dialog.getByRole("button", { name: "Remove OpenRouter" }));
    await expect(remove).toHaveBeenCalled();
  },
};
