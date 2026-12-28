import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Stage } from "../../storybook/layout.tsx";
import {
  BranchPicker,
  NoGitPill,
  ProjectPicker,
  RepositoriesPicker,
  type CarryOnOption,
  type Project,
  type SessionRepository,
  type StartingPoint,
} from "./RepoPicker.tsx";

const projects: Project[] = [
  { id: "storefront", name: "acme/storefront", path: "~/code/storefront" },
  { id: "shop", name: "shop", path: "~/code/shop", repositories: 4 },
];
const remote = [{ id: "checkout", name: "acme/checkout-service" }];
const branches = ["main", "release/2.4", "release/2.3"];
const carryOn: CarryOnOption[] = [
  {
    id: "471",
    name: "Retry failed card payments",
    branch: "retry-payments",
    kind: "pullRequest",
    description: "#471 · yours, waiting for changes",
    time: "2h",
  },
  {
    id: "468",
    name: "Smaller checkout images",
    branch: "checkout-images",
    kind: "pullRequest",
    description: "#468 · Maya’s",
    time: "1d",
  },
  {
    id: "fix/address",
    name: "fix/address",
    branch: "fix/address",
    kind: "branch",
    inYourFolder: true,
  },
  {
    id: "cdn",
    name: "Image CDN spike",
    branch: "spike/image-cdn",
    kind: "copy",
    description: "A new conversation, in the same files",
    time: "2d",
  },
];

/** The tray under the Home composer, which is `muted`, with room for what opens. */
function Tray({ children }: { children: ReactNode }) {
  return (
    <Stage>
      <div
        style={{
          display: "flex",
          gap: 2,
          width: "fit-content",
          padding: 4,
          borderRadius: "var(--radius-lg)",
          background: "var(--muted)",
        }}
      >
        {children}
      </div>
    </Stage>
  );
}

const meta = {
  title: "Onboarding/RepoPicker",
  component: ProjectPicker,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <Tray>
        <Story />
      </Tray>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Chooses where a new session works, on the tray under the Home composer: `ProjectPicker`, then `BranchPicker`, or `RepositoriesPicker` when the project has several repositories, or `NoGitPill` for a folder without git. Each is a pill that opens a list which filters as the person types. The branch pill shows only the branch, and its icon says the rest: a branch for a new one, a folder for the person's own folder, a pull request when carrying on with one. What each choice means is said in its menu, never beside the composer.",
      },
    },
  },
  args: {
    projects,
    project: "storefront",
    remote,
    onProjectChange: fn(),
    onClone: fn(),
    onAddProject: fn(),
  },
} satisfies Meta<typeof ProjectPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = () => within(document.body);
/** What opens fades in, so it is looked for until it shows. */
const seen = (find: () => HTMLElement) => waitFor(() => expect(find()).toBeVisible());

function Branches({
  start = { kind: "new", branch: "main" },
  onChange,
  notice,
}: {
  start?: StartingPoint;
  onChange?: (value: StartingPoint) => void;
  notice?: string;
}) {
  const [value, setValue] = useState(start);
  return (
    <BranchPicker
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
      branches={branches}
      folderBranch="fix/address"
      carryOn={carryOn}
      {...(notice === undefined ? {} : { notice })}
    />
  );
}

/** Closed: the last project used, and its default branch. */
export const Closed: Story = {
  render: (args) => (
    <>
      <ProjectPicker {...args} />
      <Branches />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Project: acme/storefront" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Starts from: main" })).toBeVisible();
  },
};

/** The project menu: on this computer, on GitHub and not cloned, and "Add project…". */
export const Projects: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Project/ }));
    const search = await page().findByRole("combobox", { name: "Find a project" });
    await waitFor(() => expect(search).toHaveFocus());
    await userEvent.click(page().getByRole("option", { name: /acme\/checkout-service/ }));
    await expect(args.onClone).toHaveBeenCalledWith("checkout");
    // choosing one with the keyboard closes the menu
    await userEvent.type(search, "shop");
    await userEvent.keyboard("{Enter}");
    await expect(args.onProjectChange).toHaveBeenCalledWith("shop");
    await waitFor(() => expect(page().queryByRole("combobox")).toBeNull());
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Project/ }));
    await page().findByRole("combobox", { name: "Find a project" });
  },
};

/** Searching: what does not match goes, and "Add project…" stays. */
export const Searching: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Project/ }));
    await userEvent.type(await page().findByRole("combobox"), "check");
    await waitFor(() => expect(page().getAllByRole("option")).toHaveLength(2));
    await seen(() => page().getByRole("option", { name: /Add project/ }));
  },
};

/** Looking for repositories in a folder. Typing still works. */
export const LookingForRepositories: Story = {
  args: { lookingIn: "~/code/shop" },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Project/ }));
    await seen(() => page().getByText("Looking in ~/code/shop"));
  },
};

/** Cloning: the row says how far it is. */
export const Cloning: Story = {
  args: { remote: [{ id: "checkout", name: "acme/checkout-service", progress: 42 }] },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Project/ }));
    await seen(() => page().getByRole("option", { name: /Cloning, 42%/ }));
  },
};

/** The computer with the projects is offline: the list can be read and not changed. */
export const RunnerOffline: Story = {
  args: { offline: "Sam’s MacBook is offline. You can look, and choose when it is back." },
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Project/ }));
    const row = await page().findByRole("option", { name: /shop/ });
    await expect(row).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter}");
    await expect(args.onProjectChange).not.toHaveBeenCalled();
    await expect(page().queryByRole("option", { name: /Add project/ })).toBeNull();
  },
};

/** No projects yet: "Choose a folder", with no branch picker. */
export const NoProjects: Story = {
  args: { projects: [], remote: [] },
  render: ({ project: _project, ...args }) => <ProjectPicker {...args} />,
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Choose a folder/ }));
    await userEvent.click(await page().findByRole("option", { name: /Add project/ }));
    await expect(args.onAddProject).toHaveBeenCalled();
  },
};

const onBranch = fn();

/** The branch menu: where Claude works, what to start from, and carrying on. */
export const BranchMenu: Story = {
  render: () => <Branches onChange={onBranch} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Starts from: main" }));
    await userEvent.click(await page().findByRole("option", { name: /release\/2.4/ }));
    await expect(onBranch).toHaveBeenLastCalledWith({ kind: "new", branch: "release/2.4" });
    await userEvent.click(canvas.getByRole("button", { name: "Starts from: release/2.4" }));
    await page().findByRole("option", { name: /My folder/ });
  },
};

/** In the person's own folder: a folder in place of the branch, and the pill's name says so. */
export const InYourFolder: Story = {
  render: () => <Branches start={{ kind: "folder", branch: "fix/address" }} />,
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "In your folder, on: fix/address" }),
    ).toBeVisible();
  },
};

/** Carrying on with a pull request. */
export const CarryingOn: Story = {
  render: () => <Branches start={{ kind: "carryOn", branch: "retry-payments", id: "471" }} />,
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Carrying on with: retry-payments" }),
    ).toBeVisible();
  },
};

const onCarryOn = fn();
const openCarryOn = async (canvasElement: HTMLElement) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: /Starts from/ }));
  await userEvent.click(await page().findByRole("option", { name: /Carry on with/ }));
  return page().findByRole("combobox", { name: "Find a branch, or paste a link" });
};

/** "Carry on with…" lists pull requests, then branches, then copies earlier sessions left. */
export const CarryOnMenu: Story = {
  render: () => <Branches />,
  play: async ({ canvasElement }) => {
    const search = await openCarryOn(canvasElement);
    await waitFor(() => expect(search).toHaveFocus());
    await seen(() => page().getByRole("option", { name: /#471/ }));
    await seen(() => page().getByRole("group", { name: "Earlier copies" }));
  },
};

/** It takes a pasted link. */
export const PastedLink: Story = {
  render: () => <Branches onChange={onCarryOn} />,
  play: async ({ canvasElement }) => {
    const link = "https://github.com/acme/storefront/pull/471";
    const search = await openCarryOn(canvasElement);
    await userEvent.click(search);
    await userEvent.paste(link);
    await userEvent.click(await page().findByRole("option", { name: link }));
    await expect(onCarryOn).toHaveBeenLastCalledWith({ kind: "carryOn", branch: link, id: link });
  },
};

const onOpenElsewhere = fn();

/** A branch open in the person's folder cannot be opened twice, so it offers two ways on. */
export const BranchOpenInYourFolder: Story = {
  render: () => <Branches onChange={onOpenElsewhere} />,
  play: async ({ canvasElement }) => {
    await openCarryOn(canvasElement);
    await userEvent.click(page().getByRole("option", { name: /fix\/address/ }));
    await seen(() => page().getByText("fix/address is open in your folder"));
    await seen(() => page().getByRole("option", { name: /Work there/ }));
    await userEvent.click(page().getByRole("option", { name: /New branch from it/ }));
    await expect(onOpenElsewhere).toHaveBeenLastCalledWith({ kind: "new", branch: "fix/address" });
  },
};

/** GitHub cannot be reached: it starts from the last fetch, and says when that was. */
export const RemoteNotReachable: Story = {
  render: () => (
    <Branches notice="GitHub cannot be reached. Starts from the last fetch, 2 hours ago" />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /Starts from/ }));
    await seen(() => page().getByText(/the last fetch, 2 hours ago/));
  },
};

/** A folder without git: "No git" in place of the branch, which explains itself. */
export const FolderWithoutGit: Story = {
  render: () => <NoGitPill />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Branch: No git" }));
    await seen(() => page().getByText(/This folder does not use git/));
  },
};

const repositories: SessionRepository[] = [
  { id: "storefront", name: "acme/storefront", included: true, branch: "main", branches },
  { id: "payments", name: "acme/payments-api", included: true, branch: "release/2.4", branches },
  { id: "email", name: "acme/email-templates", included: false, branch: "main", branches },
  {
    id: "ledger",
    name: "acme/ledger",
    included: false,
    branch: "main",
    branches: [],
    unavailable: "No commits yet",
  },
];

function Several({ initial = repositories }: { initial?: readonly SessionRepository[] }) {
  const [items, setItems] = useState(initial);
  const change = (id: string, part: Partial<SessionRepository>) =>
    setItems(items.map((item) => (item.id === id ? { ...item, ...part } : item)));
  return (
    <RepositoriesPicker
      repositories={items}
      onIncludedChange={(id, included) => change(id, { included })}
      onBranchChange={(id, branch) => change(id, { branch })}
      onAddFromElsewhere={fn()}
    />
  );
}

/** Several repositories: a checkbox and a starting branch for each. One without commits cannot be ticked. */
export const SeveralRepositories: Story = {
  render: () => <Several />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "In this session: 2 repositories" }));
    const list = await page().findByRole("list", { name: "Repositories in this session" });
    await expect(within(list).getByRole("checkbox", { name: "acme/ledger" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await seen(() =>
      within(list).getByRole("button", { name: "acme/payments-api starts from release/2.4" }),
    );
    await userEvent.click(within(list).getByRole("checkbox", { name: "acme/email-templates" }));
    await expect(
      within(list).getByRole("checkbox", { name: "acme/email-templates" }),
    ).toBeChecked();
  },
};

/** One ticked: the pill names it. */
export const OneRepositoryTicked: Story = {
  render: () => (
    <Several initial={repositories.map((item, index) => ({ ...item, included: index === 1 }))} />
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "In this session: acme/payments-api" }),
    ).toBeVisible();
  },
};

/** None ticked: the pill says so, and Send waits. */
export const NoneTicked: Story = {
  render: () => <Several initial={repositories.map((item) => ({ ...item, included: false }))} />,
};

/** With more than eight, none start ticked and a search box sits on top. */
export const ManyRepositories: Story = {
  render: () => (
    <Several
      initial={["web", "api", "ledger", "email", "images", "search", "auth", "admin", "docs"].map(
        (name) => ({ id: name, name: `acme/${name}`, included: false, branch: "main", branches }),
      )}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: /No repositories/ }));
    await userEvent.type(await page().findByRole("searchbox", { name: "Find a repository" }), "a");
    await expect(page().getAllByRole("checkbox").length).toBeGreaterThan(3);
    await userEvent.type(page().getByRole("searchbox"), "uth");
    await expect(page().getAllByRole("checkbox")).toHaveLength(1);
  },
};
