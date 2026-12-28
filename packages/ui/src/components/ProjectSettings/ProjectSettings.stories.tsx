import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, screen, userEvent, waitFor, within } from "storybook/test";
import { ImportStatus } from "../ImportSessions/index.ts";
import { SettingsPage } from "../SettingsLayout/index.ts";
import { ProjectNotice, type ProjectNoticeKind } from "./ProjectNotice.tsx";
import {
  ProjectSettings,
  type ProjectRepository,
  type ProjectSettingsProps,
} from "./ProjectSettings.tsx";

const storefront: ProjectRepository = {
  id: "storefront",
  name: "acme/storefront",
  path: "storefront",
  branch: "main",
  branches: ["main", "release/2.4", "fix/address"],
  included: true,
  commands: { setUp: "pnpm install", run: "pnpm dev" },
};
const repositories: ProjectRepository[] = [
  {
    id: "payments",
    name: "acme/payments-api",
    path: "payments-api",
    branch: "release/2.4",
    branches: ["main", "release/2.4", "release/2.3"],
    included: true,
    commands: { setUp: "pnpm install && pnpm db:migrate", run: "pnpm dev --port $PORT" },
  },
  storefront,
  {
    id: "old",
    name: "acme/old-shop",
    path: "old-shop",
    branch: "main",
    branches: ["main"],
    included: false,
    commands: { setUp: "", run: "" },
  },
  {
    id: "ledger",
    name: "acme/ledger",
    path: "ledger",
    branch: "",
    branches: [],
    included: false,
    unusable: "no commits yet",
    commands: { setUp: "", run: "" },
  },
  {
    id: "email",
    name: "acme/email-templates",
    path: "~/code/email-templates",
    fromElsewhere: true,
    branch: "main",
    branches: ["main"],
    included: true,
    commands: { setUp: "", run: "" },
  },
];

const onNotice = fn();

/** Keeps what is changed, as the app would. */
function Live(props: ProjectSettingsProps) {
  const [name, setName] = useState(props.name);
  const [repos, setRepos] = useState(props.repositories);
  const [project, setProject] = useState(props.commands ?? { setUp: "", run: "" });
  const edit = (id: string, part: Partial<ProjectRepository>) =>
    setRepos(repos.map((item) => (item.id === id ? { ...item, ...part } : item)));
  return (
    <div style={{ display: "flex", flexDirection: "column", height: 760 }}>
      <SettingsPage title={name} parent={{ label: "New sessions", onPress: fn() }}>
        <ProjectSettings
          {...props}
          name={name}
          onNameChange={(next) => {
            setName(next);
            props.onNameChange?.(next);
          }}
          repositories={repos}
          onBranchChange={(id, branch) => {
            edit(id, { branch });
            props.onBranchChange?.(id, branch);
          }}
          onIncludedChange={(id, included) => {
            edit(id, { included });
            props.onIncludedChange?.(id, included);
          }}
          commands={project}
          onCommandsChange={(next, id) => {
            if (id === undefined) setProject(next);
            else edit(id, { commands: next });
            props.onCommandsChange?.(next, id);
          }}
        />
      </SettingsPage>
    </div>
  );
}

const meta = {
  title: "Settings/ProjectSettings",
  component: ProjectSettings,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "One project’s page in Settings. A project is a folder with one repository or several, so with one there is no list of them and its branch is under Each session. Files to copy are only what the person chose. Commands can be for the whole project, for one repository, or both, and the project’s Run wins when there is one. There is no Save button: text applies when its field is left, and Esc puts it back.",
      },
    },
  },
  render: (args) => <Live {...args} />,
  args: {
    name: "shop",
    folder: "~/code/shop",
    repositories,
    branchPrefix: "atelier/",
    branchPrefixes: [
      { value: "atelier/", label: "atelier/" },
      { value: "sam/", label: "sam/" },
      { value: "", label: "Nothing" },
    ],
    permissions: "edit",
    permissionModes: [
      { value: "ask", label: "Ask every time" },
      { value: "edit", label: "Allow edits" },
      { value: "plan", label: "Plan first" },
    ],
    files: [
      { id: "a", path: ".env.local", detail: "acme/storefront" },
      { id: "b", path: ".env.test", detail: "acme/payments-api" },
    ],
    commands: { setUp: "docker compose pull", run: "docker compose up" },
    onNameChange: fn(),
    onOpenFolder: fn(),
    onMoveFolder: fn(),
    onBranchChange: fn(),
    onIncludedChange: fn(),
    onLookAgain: fn(),
    onAddRepository: fn(),
    onAddFile: fn(),
    onRemoveFile: fn(),
    onRunInMyFolderChange: fn(),
    onCommandsChange: fn(),
  },
} satisfies Meta<typeof ProjectSettings>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Several repositories: in, left out, one that cannot be used yet, and one from elsewhere. */
export const SeveralRepositories: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Starts from, acme/storefront: main" }),
    );
    await userEvent.click(await screen.findByRole("option", { name: /release\/2.4/ }));
    await expect(args.onBranchChange).toHaveBeenCalledWith("storefront", "release/2.4");
    await waitFor(() => expect(screen.queryByRole("option")).toBeNull());
    await userEvent.click(
      canvas.getByRole("switch", { name: "Use acme/old-shop in new sessions" }),
    );
    await expect(args.onIncludedChange).toHaveBeenCalledWith("old", true);
    await expect(
      canvas.getByRole("switch", { name: "Use acme/ledger in new sessions" }),
    ).toHaveAttribute("aria-disabled", "true");
  },
};

/** Text applies when its field is left or on Enter, and Esc puts it back. */
export const Commands: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const project = within(canvas.getByRole("region", { name: "Commands for the whole project" }));
    const run = project.getByRole("textbox", { name: "Run" });
    await userEvent.type(run, " --build{Escape}");
    await expect(run).toHaveValue("docker compose up");
    await expect(args.onCommandsChange).not.toHaveBeenCalled();
    await userEvent.type(run, " --build{Enter}");
    await expect(args.onCommandsChange).toHaveBeenLastCalledWith(
      { setUp: "docker compose pull", run: "docker compose up --build" },
      undefined,
    );
    // one repository's own, which are closed until they are wanted
    await userEvent.click(canvas.getByRole("button", { name: /acme\/storefront.*pnpm install/ }));
    const own = within(await canvas.findByRole("group", { name: "acme/storefront" }));
    await userEvent.type(own.getByRole("textbox", { name: "Set up" }), " --offline");
    await userEvent.tab();
    await expect(args.onCommandsChange).toHaveBeenLastCalledWith(
      { setUp: "pnpm install --offline", run: "pnpm dev" },
      "storefront",
    );
  },
};

/** A name cannot be empty, so an empty one goes back. */
export const Renaming: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByRole("textbox", { name: "Name" });
    await userEvent.clear(name);
    await userEvent.tab();
    await expect(name).toHaveValue("shop");
    await userEvent.clear(name);
    await userEvent.type(name, "Acme shop{Enter}");
    await expect(args.onNameChange).toHaveBeenCalledTimes(1);
    await expect(canvas.getByRole("heading", { level: 1 })).toHaveTextContent("Acme shop");
  },
};

/** One repository, in the folder itself: no list, and a row to add another. */
export const OneRepository: Story = {
  args: {
    name: "acme/storefront",
    folder: "~/code/storefront",
    repositories: [storefront],
    files: [
      { id: "a", path: ".env.local", detail: "Not in git, and the project needs it to run" },
      { id: "b", path: "certs/dev.pem" },
    ],
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("region", { name: "Repositories" })).toBeNull();
    await expect(canvas.getByRole("button", { name: "Starts from: main" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Stop copying certs/dev.pem" }));
    await expect(args.onRemoveFile).toHaveBeenCalledWith("b");
  },
};

const notice = (kind: ProjectNoticeKind) => <ProjectNotice notice={kind} onAction={onNotice} />;

/** No repositories: no branches and no copies, so nothing about them is asked. */
export const NoRepositories: Story = {
  args: {
    name: "notes",
    folder: "~/Documents/notes",
    repositories: [],
    files: [],
    notice: notice({ kind: "none" }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("region", { name: "Files to copy" })).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Look again" }));
    await expect(onNotice).toHaveBeenCalledWith("look-again");
  },
};

/** Looking for repositories in the folder. */
export const Looking: Story = {
  args: { repositoriesNotice: notice({ kind: "looking", folder: "~/code/shop" }) },
};

/** A repository appeared in the folder. It is left out until it is added. */
export const ANewOneAppeared: Story = {
  args: { repositoriesNotice: notice({ kind: "new", name: "acme/search" }) },
};

/** The folder that was chosen has no repository in it. */
export const NotARepository: Story = {
  args: { repositoriesNotice: notice({ kind: "not-a-repository", path: "~/Desktop/drafts" }) },
};

/** The one that was chosen is in the project already. */
export const AlreadyInTheProject: Story = {
  args: { repositoriesNotice: notice({ kind: "already-here", name: "acme/storefront" }) },
};

/** It is a project of its own too, which is fine. */
export const InAnotherProjectToo: Story = {
  args: { repositoriesNotice: notice({ kind: "own-project", name: "acme/design-tokens" }) },
};

/** The project's folder is somewhere else now. */
export const FolderHasMoved: Story = {
  args: { notice: notice({ kind: "folder-moved", folder: "~/code/shop", sessions: 14 }) },
};

/** One repository is gone from the folder. */
export const OneIsGone: Story = {
  args: { repositoriesNotice: notice({ kind: "repository-gone", name: "acme/payments-api" }) },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Leave it out" }));
    await expect(onNotice).toHaveBeenCalledWith("leave-out");
  },
};

/** One that was left out is still used by sessions that have it. */
export const LeftOutWhileInUse: Story = {
  args: {
    repositoriesNotice: notice({ kind: "in-use", name: "acme/storefront", sessions: 2 }),
    repositories: repositories.map((item) =>
      item.id === "storefront" ? { ...item, included: false } : item,
    ),
  },
};

/** The terminal was used again since its sessions were brought in. */
export const NewerSessions: Story = {
  args: {
    notice: (
      <ImportStatus
        program="Claude Code"
        state={{ kind: "newer", sessions: 2, where: "acme/storefront" }}
      />
    ),
  },
};
