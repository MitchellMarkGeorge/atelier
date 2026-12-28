import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button, IconButton } from "../Button/index.ts";
import { Field, FieldDescription, FieldError, FieldLabel } from "../Field/index.ts";
import {
  HeldApproval,
  HeldApprovalBody,
  HeldApprovalCommand,
  HeldApprovalFooter,
  HeldApprovalHeader,
  HeldApprovalReason,
  HeldApprovalTitle,
} from "../HeldApproval/index.ts";
import { Icon } from "../Icon/index.ts";
import { Close, Expand, Problem, Submenu, Tool } from "../Icon/icons.ts";
import { Input } from "../Input/index.ts";
import { Popover, PopoverContent, PopoverTrigger } from "../Popover/index.ts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../Select/index.ts";
import { StatusDot, type StatusDotState } from "../StatusDot/index.ts";
import { Switch } from "../Switch/index.ts";
import styles from "./McpServers.module.css";
import { detectSource, type ServerSource } from "./source.ts";

export interface ServerLogoProps {
  /**
   * the server's own logo, already fetched, cleaned and kept by the app. Left out, a plug: many
   * servers send none
   */
  logo?: ReactNode;
  /** 16px, and 14px in a step */
  size?: 14 | 16;
}

/**
 * A server's logo, in its own colours, never tinted for a state. It always sits beside the
 * server's name, so it is decoration. It proves nothing: any server can send any logo, so
 * cards where the address or the command is what to check do not have one.
 */
export function ServerLogo({ logo, size = 16 }: ServerLogoProps) {
  return (
    <span
      aria-hidden
      data-slot="server-logo"
      className={styles.logo}
      style={{ width: size, height: size }}
    >
      {logo ?? <Icon icon={Tool} size={size} />}
    </span>
  );
}

export type ServerState =
  | "connecting"
  | "reconnecting"
  | "connected"
  | "signing-in"
  | "needs-sign-in"
  | "could-not-start"
  | "not-reachable"
  | "not-allowed"
  | "off"
  | "blocked";

const STATE: Record<ServerState, { dot: StatusDotState; word: string }> = {
  connecting: { dot: "working", word: "Connecting" },
  reconnecting: { dot: "working", word: "Reconnecting" },
  connected: { dot: "done", word: "Connected" },
  "signing-in": { dot: "waiting", word: "Signing in" },
  "needs-sign-in": { dot: "waiting", word: "Needs sign-in" },
  "could-not-start": { dot: "failed", word: "Could not start" },
  "not-reachable": { dot: "failed", word: "Not reachable" },
  "not-allowed": { dot: "idle", word: "Not allowed yet" },
  off: { dot: "idle", word: "Off" },
  blocked: { dot: "idle", word: "Blocked" },
};

export interface McpServer {
  id: string;
  name: string;
  logo?: ReactNode;
  state: ServerState;
  /** after the state's word: "2 of 5" */
  progress?: string;
  /**
   * where it comes from or runs ("mcp.linear.app · 23 tools"), or the reason when something is
   * wrong ("DATABASE_URL is not set")
   */
  detail: string;
}

function StateWord({ server }: { server: McpServer }) {
  const { dot, word } = STATE[server.state];
  return (
    <span className={styles.state} data-state={dot}>
      <StatusDot state={dot} />
      {word}
      {server.progress === undefined ? "" : `, ${server.progress}`}
    </span>
  );
}

export interface McpServerListProps extends Omit<ComponentProps<"ul">, "children"> {
  /** what the list holds: "All your projects", or a project's name */
  "aria-label": string;
  servers: readonly McpServer[];
  /** opens the server's own page */
  onOpen?: (id: string) => void;
  /** at most one button for each: Sign in, Show output, Turn on */
  action?: (server: McpServer) => ReactNode;
}

/**
 * The servers that apply in one place: all your projects, or one of them. A row has the logo,
 * the name, where it comes from, its state as a dot and a word, at most one button, and opens
 * the server's page.
 */
export function McpServerList({
  servers,
  onOpen,
  action,
  className,
  ...props
}: McpServerListProps) {
  return (
    <ul data-slot="mcp-server-list" className={cn(styles.list, className)} {...props}>
      {servers.map((server) => (
        <li key={server.id} className={styles.server}>
          <ServerLogo {...(server.logo === undefined ? {} : { logo: server.logo })} />
          <span className={styles.words}>
            {onOpen ? (
              <button type="button" className={styles.open} onClick={() => onOpen(server.id)}>
                {server.name}
                <span className={styles.srOnly}>, {STATE[server.state].word}</span>
              </button>
            ) : (
              <span className={styles.name}>{server.name}</span>
            )}
            <span className={styles.detail}>{server.detail}</span>
          </span>
          <StateWord server={server} />
          <span className={styles.action}>{action?.(server)}</span>
          {onOpen && <Icon icon={Submenu} size={14} />}
        </li>
      ))}
    </ul>
  );
}

export type ToolSetting = "allowed" | "ask" | "off";
const SETTINGS: Record<ToolSetting, string> = { allowed: "Allowed", ask: "Ask first", off: "Off" };

export interface McpTool {
  /** as the server names it: "search_issues" */
  name: string;
  description?: string;
  setting: ToolSetting;
}

export interface McpToolGroupProps {
  /** "Only read", or "Can change things": the server's own claim */
  heading: string;
  tools: readonly McpTool[];
  onSettingChange?: (tool: string, setting: ToolSetting) => void;
  /** the one setting for the whole group */
  onAllChange?: (setting: ToolSetting) => void;
}

function SettingSelect({
  label,
  value,
  shown,
  onChange,
}: {
  /** the tool it is for. Left out, what it shows is its name */
  label?: string;
  value: ToolSetting | null;
  shown: string;
  onChange?: ((setting: ToolSetting) => void) | undefined;
}) {
  return (
    <Select
      items={SETTINGS}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChange?.(next);
      }}
    >
      <SelectTrigger
        variant="inline"
        aria-label={label === undefined ? shown : `${label}: ${shown}`}
      >
        <SelectValue>{shown}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        {(["allowed", "ask", "off"] as const).map((setting) => (
          <SelectItem key={setting} value={setting}>
            {SETTINGS[setting]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/**
 * Some of a server's tools, each Allowed, Ask first or Off, with one setting for them all.
 * Every tool starts at Ask first. Whether a tool only reads is the server's own claim, so the
 * grouping never allows anything by itself.
 */
export function McpToolGroup({ heading, tools, onSettingChange, onAllChange }: McpToolGroupProps) {
  const headingId = useId();
  const first = tools[0]?.setting;
  const all = first !== undefined && tools.every((tool) => tool.setting === first) ? first : null;
  return (
    <section aria-labelledby={headingId} data-slot="mcp-tool-group" className={styles.group}>
      <div className={styles.groupHead}>
        <h2 id={headingId} className={styles.heading}>
          {heading}
        </h2>
        <span className={styles.count}>
          {tools.length} {tools.length === 1 ? "tool" : "tools"}
        </span>
        <SettingSelect
          value={all}
          shown={`All: ${all === null ? "Mixed" : SETTINGS[all]}`}
          onChange={onAllChange}
        />
      </div>
      <ul className={styles.list}>
        {tools.map((tool) => (
          <li key={tool.name} className={styles.server}>
            <span className={styles.words}>
              <span className={styles.name}>{tool.name}</span>
              {tool.description !== undefined && (
                <span className={styles.detail}>{tool.description}</span>
              )}
            </span>
            <SettingSelect
              label={tool.name}
              value={tool.setting}
              shown={SETTINGS[tool.setting]}
              onChange={(setting) => onSettingChange?.(tool.name, setting)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

const SOURCE: Record<ServerSource, string> = {
  address: "An address. It runs on the server’s own computer.",
  command: "A command. It runs on your computer, and you see it before anything starts.",
  settings: "A block of settings. Atelier takes the server from it.",
};

export interface AddMcpServerProps {
  /** where it can apply: every project, then each one */
  scopes: readonly { value: string; label: string }[];
  onAdd?: (server: { source: string; kind: ServerSource; name: string; scope: string }) => void;
  onCancel?: () => void;
  /** why it could not be added */
  error?: string;
}

/**
 * Adding a server: one field for an address, a command or a block of settings, and Atelier
 * says which it took it for. Then a name and where it applies. A command is not started from
 * here: `RunServerConfirm` comes first.
 */
export function AddMcpServer({ scopes, onAdd, onCancel, error }: AddMcpServerProps) {
  const [source, setSource] = useState("");
  const [name, setName] = useState("");
  const [scope, setScope] = useState(scopes[0]?.value ?? "");
  const kind = detectSource(source);
  return (
    <form
      data-slot="add-mcp-server"
      aria-label="Add an MCP server"
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (kind !== undefined) onAdd?.({ source: source.trim(), kind, name: name.trim(), scope });
      }}
    >
      <Field invalid={error !== undefined}>
        <FieldLabel>Address, command or settings</FieldLabel>
        <Input
          value={source}
          placeholder="https://mcp.linear.app"
          spellCheck={false}
          onChange={(event) => setSource(event.target.value)}
        />
        {error === undefined ? (
          <FieldDescription aria-live="polite">
            {kind === undefined ? "Paste what the server’s instructions give you." : SOURCE[kind]}
          </FieldDescription>
        ) : (
          <FieldError>{error}</FieldError>
        )}
      </Field>
      <div className={styles.pair}>
        <Field>
          <FieldLabel>Name</FieldLabel>
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field>
          <FieldLabel>Where it applies</FieldLabel>
          <Select
            items={scopes}
            value={scope}
            onValueChange={(next) => {
              if (next !== null) setScope(next);
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {scopes.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <div className={styles.buttons}>
        <Button type="submit" disabled={kind === undefined || name.trim() === ""}>
          {kind === "command" ? "Continue" : "Add"}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

export interface RunServerConfirmProps {
  /** the whole command, never shortened */
  command: string;
  /** anything unusual in it: "It saves to ~/Desktop, outside your project." */
  warnings?: readonly string[];
  onRun?: () => void;
  onCancel?: () => void;
}

/**
 * Before a server runs on the person's computer: the whole command, what a program like it can
 * reach, and anything unusual in the command. There is no logo, because the command is what to
 * check. The risk comes before the buttons.
 */
export function RunServerConfirm({
  command,
  warnings = [],
  onRun,
  onCancel,
}: RunServerConfirmProps) {
  return (
    <HeldApproval announce="polite">
      <HeldApprovalHeader>
        <HeldApprovalTitle>Run this on your computer?</HeldApprovalTitle>
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <HeldApprovalCommand className={styles.whole}>{command}</HeldApprovalCommand>
        <HeldApprovalReason>
          This starts a program that can open the same files and accounts as you can. Go on only if
          you trust where the command came from.
        </HeldApprovalReason>
        {warnings.map((warning) => (
          <p key={warning} className={styles.warning}>
            <Icon icon={Problem} size={14} />
            {warning}
          </p>
        ))}
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button onClick={onRun}>Add and start</Button>
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </HeldApprovalFooter>
    </HeldApproval>
  );
}

export interface ServerChangedProps {
  name: string;
  /** where it was changed: ".mcp.json" */
  file: string;
  /** the command or address that was allowed */
  before: string;
  now: string;
  onAllow?: () => void;
  onKeepOff?: () => void;
}

/** A project changed a server the person had allowed. It is off again until they look. */
export function ServerChanged({ name, file, before, now, onAllow, onKeepOff }: ServerChangedProps) {
  return (
    <HeldApproval announce="polite">
      <HeldApprovalHeader>
        <HeldApprovalTitle>{name} has changed</HeldApprovalTitle>
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <HeldApprovalReason>
          Someone changed it in {file} since you allowed it. It is off until you look.
        </HeldApprovalReason>
        <span className={styles.detail}>Before</span>
        <HeldApprovalCommand aria-label="Before" className={styles.whole}>
          {before}
        </HeldApprovalCommand>
        <span className={styles.detail}>Now</span>
        <HeldApprovalCommand aria-label="Now" className={styles.whole}>
          {now}
        </HeldApprovalCommand>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button onClick={onAllow}>Allow the new one</Button>
        <Button variant="ghost" onClick={onKeepOff}>
          Keep it off
        </Button>
      </HeldApprovalFooter>
    </HeldApproval>
  );
}

export interface ServerQuestionProps {
  /** the server that asks. The answer goes to it and not to the agent */
  name: string;
  logo?: ReactNode;
  /** in the server's own words */
  question: string;
  /** the fields to answer with: a `RadioGroup`, an `Input` */
  children: ReactNode;
  onAnswer?: () => void;
  /** tells the server no */
  onDecline?: () => void;
  /** gives the server no answer */
  onClose?: () => void;
}

/** A server's own question, titled with the server because the answer goes there. */
export function ServerQuestion({
  name,
  logo,
  question,
  children,
  onAnswer,
  onDecline,
  onClose,
}: ServerQuestionProps) {
  return (
    <HeldApproval>
      <HeldApprovalHeader>
        <ServerLogo {...(logo === undefined ? {} : { logo })} />
        <HeldApprovalTitle>{name} has a question</HeldApprovalTitle>
        <IconButton icon={Close} label="Close without answering" size="sm" onClick={onClose} />
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <p className={styles.quote}>“{question}”</p>
        {children}
        <HeldApprovalReason>
          Your answer goes to {name}. Never give a server a password or key here.
        </HeldApprovalReason>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button onClick={onAnswer}>Send answer</Button>
        <Button variant="ghost" onClick={onDecline}>
          Decline
        </Button>
      </HeldApprovalFooter>
    </HeldApproval>
  );
}

export interface ServerOpensPageProps {
  name: string;
  /** why, in the server's own words */
  reason: string;
  /** the full address. The site is read from it, so the two cannot disagree */
  address: string;
  onOpen?: () => void;
  onDecline?: () => void;
  onClose?: () => void;
}

function siteOf(address: string): string {
  try {
    return new URL(address).host;
  } catch {
    return "an address that cannot be read";
  }
}

/**
 * A server wants the person to open a page. It names the site, shows the full address and
 * opens nothing until asked. No logo: the address is what to check.
 */
export function ServerOpensPage({
  name,
  reason,
  address,
  onOpen,
  onDecline,
  onClose,
}: ServerOpensPageProps) {
  return (
    <HeldApproval>
      <HeldApprovalHeader>
        <HeldApprovalTitle>{name} wants you to open a page</HeldApprovalTitle>
        <IconButton icon={Close} label="Close without answering" size="sm" onClick={onClose} />
      </HeldApprovalHeader>
      <HeldApprovalBody>
        <p className={styles.quote}>“{reason}”</p>
        <p className={styles.quote}>
          Goes to <strong>{siteOf(address)}</strong>
        </p>
        <HeldApprovalCommand aria-label="Address" className={styles.whole}>
          {address}
        </HeldApprovalCommand>
        <HeldApprovalReason>
          What you type there stays between you and {name}. Atelier and the agent do not see it.
        </HeldApprovalReason>
      </HeldApprovalBody>
      <HeldApprovalFooter>
        <Button onClick={onOpen}>Open in browser</Button>
        <Button variant="ghost" onClick={onDecline}>
          Decline
        </Button>
      </HeldApprovalFooter>
    </HeldApproval>
  );
}

export interface SessionServersProps {
  /** this session's servers, with the one that needs attention first */
  servers: readonly McpServer[];
  /** what the pill says: "orders-db could not start" */
  children: ReactNode;
  /** turns a server on or off in this session alone */
  onEnabledChange?: (id: string, enabled: boolean) => void;
}

/**
 * In the row under the composer, only while a server needs attention: what is wrong, and a
 * menu of this session's servers with a switch each.
 */
export function SessionServers({ servers, children, onEnabledChange }: SessionServersProps) {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="ghost" size="sm" className={styles.sessionPill} />}>
        <Icon icon={Tool} />
        {children}
        <Icon icon={Expand} />
      </PopoverTrigger>
      <PopoverContent align="start" side="top" aria-label="MCP servers in this session">
        <span className={styles.detail}>MCP servers in this session</span>
        <ul className={styles.sessionList}>
          {servers.map((server) => (
            <li key={server.id} className={styles.sessionServer}>
              <ServerLogo {...(server.logo === undefined ? {} : { logo: server.logo })} />
              <span className={styles.words}>
                <span className={styles.name}>{server.name}</span>
                <StateWord server={server} />
              </span>
              <Switch
                aria-label={`${server.name} in this session`}
                checked={server.state !== "off"}
                onCheckedChange={(enabled) => onEnabledChange?.(server.id, enabled)}
              />
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
