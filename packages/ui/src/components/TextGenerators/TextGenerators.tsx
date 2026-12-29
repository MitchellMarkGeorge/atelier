import { useState, type ReactNode } from "react";
import { cn } from "../../lib/cn.ts";
import { Button, IconButton, type ButtonProps } from "../Button/index.ts";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../Dialog/index.ts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../DropdownMenu/index.ts";
import { Field, FieldDescription, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import {
  Add,
  Choose,
  Hide,
  Key,
  More,
  Problem,
  Ready,
  Reveal,
  ThisComputer,
} from "../Icon/icons.ts";
import { Input } from "../Input/index.ts";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "../InputGroup/index.ts";
import { Popover, PopoverContent, PopoverTrigger } from "../Popover/index.ts";
import { PickerMenu } from "../RepoPicker/PickerMenu.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../Select/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import { Switch } from "../Switch/index.ts";
import { SetupCard, SetupRow, type SetupRowProps } from "../YourAgents/index.ts";
import { hostOf, isThisComputer } from "./address.ts";
import styles from "./TextGenerators.module.css";

export type TextGeneratorState =
  /** `took` is there when it has just been tested: "0.6s" */
  | { kind: "works"; took?: string }
  | { kind: "testing" }
  | { kind: "rejected" }
  /** nothing answers at its address */
  | { kind: "not-reachable" }
  | { kind: "no-credit" }
  /** the service no longer has the model that was chosen */
  | { kind: "model-gone"; model: string };

export interface TextGenerator {
  id: string;
  /** the service, or what the person calls their own address: "OpenRouter", "On this Mac" */
  name: string;
  /** the address, for one that is not a service Atelier knows */
  address?: string;
  /** the last four characters of its key. Left out, it needs none */
  keyEnds?: string;
  on: boolean;
  state: TextGeneratorState;
}

export interface TextGeneratorListProps {
  generators: readonly TextGenerator[];
  /** who writes when one of these cannot: "Claude" */
  agent: string;
  onTest?: (id: string) => void;
  onEnabledChange?: (id: string, on: boolean) => void;
  onReplaceKey?: (id: string) => void;
  onChooseModel?: (id: string) => void;
  /** asks first: `RemoveTextGenerator` */
  onRemove?: (id: string) => void;
  /** opens `AddTextGenerator` */
  onAdd?: () => void;
}

function describe(generator: TextGenerator): Pick<SetupRowProps, "detail" | "state"> {
  const { state, name, address, keyEnds } = generator;
  const key = keyEnds === undefined ? "no key" : `ends in ${keyEnds}`;
  const where =
    address === undefined
      ? keyEnds === undefined
        ? "No key"
        : `Ends in ${keyEnds} · in this computer’s keychain`
      : `${address} · ${key}`;
  if (!generator.on) {
    return { detail: keyEnds === undefined ? "Off" : "Off. Its key stays in the keychain." };
  }
  switch (state.kind) {
    case "works":
      return {
        detail: state.took === undefined ? where : `Answered in ${state.took}`,
        state: { tone: "ok", label: "Works" },
      };
    case "testing":
      return {
        detail: "Asking it for one short title.",
        state: { tone: "busy", label: "Testing" },
      };
    case "rejected":
      return {
        detail: `${name} says this key is not valid.`,
        state: { tone: "broken", label: "Rejected" },
      };
    case "not-reachable":
      return {
        detail: `Nothing answers at ${hostOf(address ?? "") ?? name}. Is it running?`,
        state: { tone: "broken", label: "Not reachable" },
      };
    case "no-credit":
      return {
        detail: "The key works, but the account has no credit.",
        state: { tone: "attention", label: "Out of credit" },
      };
    default:
      return {
        detail: `${name} no longer has ${state.model}.`,
        state: { tone: "attention", label: "No model" },
      };
  }
}

/**
 * The services that write titles, branch names and commit messages in the agent's place. Each
 * is tested, turned on and off, and removed by itself. When none of them works the agent
 * writes, so nothing here can stop a session.
 */
export function TextGeneratorList({
  generators,
  agent,
  onTest,
  onEnabledChange,
  onReplaceKey,
  onChooseModel,
  onRemove,
  onAdd,
}: TextGeneratorListProps) {
  const failing = generators.some(
    ({ on, state }) => on && state.kind !== "works" && state.kind !== "testing",
  );
  return (
    <div className={styles.list}>
      <SetupCard aria-label="Text generators">
        {generators.map((generator) => {
          const { id, name, on, state } = generator;
          const act = (label: string, onClick: () => void, variant: ButtonProps["variant"]) => (
            <Button variant={variant} size="sm" aria-label={`${label}: ${name}`} onClick={onClick}>
              {label}
            </Button>
          );
          return (
            <SetupRow
              key={id}
              mark={<Icon icon={isThisComputer(generator.address ?? "") ? ThisComputer : Key} />}
              name={name}
              {...describe(generator)}
              action={
                <>
                  {on &&
                    state.kind !== "testing" &&
                    (state.kind === "rejected"
                      ? act("Replace key", () => onReplaceKey?.(id), "outline")
                      : state.kind === "model-gone"
                        ? act("Choose another", () => onChooseModel?.(id), "outline")
                        : act(
                            state.kind === "works" ? "Test" : "Test again",
                            () => onTest?.(id),
                            state.kind === "not-reachable" ? "outline" : "ghost",
                          ))}
                  <Switch
                    aria-label={name}
                    checked={on}
                    onCheckedChange={(next) => onEnabledChange?.(id, next)}
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<IconButton icon={More} size="sm" label={`More for ${name}`} />}
                    />
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => onChooseModel?.(id)}>
                        Choose the model…
                      </DropdownMenuItem>
                      {generator.keyEnds !== undefined && (
                        <DropdownMenuItem onClick={() => onReplaceKey?.(id)}>
                          Replace the key…
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onClick={() => onRemove?.(id)}>Remove…</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              }
            />
          );
        })}
        <div className={styles.add}>
          <Button variant="ghost" size="sm" onClick={onAdd}>
            <Icon icon={Add} />
            Add a text generator
          </Button>
        </div>
      </SetupCard>
      <p role="status" className={styles.note}>
        {failing && `${agent} writes titles and commit messages until it works.`}
      </p>
    </div>
  );
}

export interface GeneratorService {
  id: string;
  name: string;
}

/** What has been filled in. `address` is only for "Another address". */
export interface GeneratorDraft {
  /** a service's id, or `address` */
  service: string;
  address: string;
  key: string;
  model: string;
}

export type GeneratorTest =
  | { kind: "testing" }
  /** how long one short title took: "0.6s" */
  | { kind: "works"; took: string }
  /** why, in the service's words */
  | { kind: "failed"; says: string };

export interface AddTextGeneratorProps {
  open: boolean;
  services: readonly GeneratorService[];
  /** the models the service said it has. Empty until it has been asked */
  models: readonly string[];
  /** the list is being asked for */
  refreshing?: boolean;
  /** something to say about the list: "41 models, 3 of them new", or why it could not be had */
  modelsNote?: string;
  /** asks the service for its models again */
  onRefresh?: (draft: GeneratorDraft) => void;
  /** of the last `onTest`. It is put aside when anything is changed after it */
  test?: GeneratorTest;
  onTest?: (draft: GeneratorDraft) => void;
  onAdd?: (draft: GeneratorDraft) => void;
  onCancel?: () => void;
  /** what to begin with, when one is being changed */
  defaultDraft?: Partial<GeneratorDraft>;
}

/**
 * Adding a text generator: a service or an address, its key, a model and a test. A box says
 * what the service will receive before it can be turned on, which waits for a test that worked.
 */
export function AddTextGenerator({ open, onCancel, ...props }: AddTextGeneratorProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel?.();
      }}
    >
      <DialogContent>
        {/* inside, so that a key that was typed is gone when it is opened again */}
        <AddForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

const ANOTHER = "address";
const same = (a: GeneratorDraft, b: GeneratorDraft | undefined) =>
  b !== undefined &&
  a.service === b.service &&
  a.address === b.address &&
  a.key === b.key &&
  a.model === b.model;

function AddForm({
  services,
  models,
  refreshing = false,
  modelsNote,
  onRefresh,
  test,
  onTest,
  onAdd,
  defaultDraft,
}: Omit<AddTextGeneratorProps, "open" | "onCancel">) {
  const [draft, setDraft] = useState<GeneratorDraft>({
    service: services[0]?.id ?? ANOTHER,
    address: "",
    key: "",
    model: "",
    ...defaultDraft,
  });
  const [tested, setTested] = useState<GeneratorDraft | undefined>(
    test === undefined ? undefined : draft,
  );
  const [revealed, setRevealed] = useState(false);
  const change = (part: Partial<GeneratorDraft>) => setDraft({ ...draft, ...part });

  const another = draft.service === ANOTHER;
  const name = services.find((item) => item.id === draft.service)?.name;
  const reachable = another ? hostOf(draft.address) !== undefined : draft.key !== "";
  const result = same(draft, tested) ? test : undefined;
  const items = [
    ...services.map((item) => ({ value: item.id, label: item.name })),
    { value: ANOTHER, label: "Another address" },
  ];
  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        if (result?.kind === "works") onAdd?.(draft);
      }}
    >
      <DialogHeader>
        <DialogTitle>Add a text generator</DialogTitle>
        <DialogDescription>
          It writes titles, branch names and commit messages. Your agent still does everything else.
        </DialogDescription>
      </DialogHeader>
      <Field>
        <FieldLabel>Service</FieldLabel>
        <Select
          items={items}
          value={draft.service}
          onValueChange={(service) => {
            if (service !== null) setDraft({ service, address: "", key: "", model: "" });
          }}
        >
          <SelectTrigger className={cn(styles.service)}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      {another && (
        <Field>
          <FieldLabel>Address</FieldLabel>
          <Input
            value={draft.address}
            placeholder="http://localhost:11434/v1"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => change({ address: event.target.value })}
          />
          <FieldDescription>Any address that speaks OpenAI’s format.</FieldDescription>
        </Field>
      )}
      <Field>
        <FieldLabel>{another ? "Key, if it needs one" : "API key"}</FieldLabel>
        <InputGroup>
          <InputGroupInput
            type={revealed ? "text" : "password"}
            value={draft.key}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => change({ key: event.target.value })}
          />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              aria-label={revealed ? "Hide the key" : "Show the key"}
              aria-pressed={revealed}
              onClick={() => setRevealed(!revealed)}
            >
              <Icon icon={revealed ? Hide : Reveal} />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
        <FieldDescription>Kept in this computer’s keychain.</FieldDescription>
      </Field>
      <div className={styles.model}>
        <span className={styles.label}>Model</span>
        <div className={styles.beside}>
          <ModelPicker
            models={models}
            model={draft.model}
            onModelChange={(model) => change({ model })}
          />
          <Button
            variant="ghost"
            size="sm"
            busy={refreshing}
            disabled={!reachable}
            onClick={() => onRefresh?.(draft)}
          >
            {refreshing ? "Asking" : models.length === 0 ? "Get the list" : "Refresh the list"}
          </Button>
          <span className={styles.spacer} />
          <Button
            variant="outline"
            size="sm"
            disabled={!reachable || draft.model === "" || result?.kind === "testing"}
            onClick={() => {
              setTested(draft);
              onTest?.(draft);
            }}
          >
            Test
          </Button>
        </div>
        {modelsNote !== undefined && <p className={styles.note}>{modelsNote}</p>}
        <p role="status" className={styles.result} data-result={result?.kind}>
          {result?.kind === "testing" && (
            <>
              <StatusDot state="working" />
              Asking it for one short title
            </>
          )}
          {result?.kind === "works" && (
            <>
              <Icon icon={Ready} size={14} />
              Works · {result.took}
            </>
          )}
          {result?.kind === "failed" && (
            <>
              <Icon icon={Problem} size={14} />
              {result.says}
            </>
          )}
        </p>
      </div>
      <Receives
        name={another ? hostOf(draft.address) : name}
        local={another && isThisComputer(draft.address)}
      />
      <DialogFooter>
        <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
        <Button type="submit" disabled={result?.kind !== "works"}>
          Turn it on
        </Button>
      </DialogFooter>
    </form>
  );
}

/** What is sent, and what is taken out first, said before it can be turned on. */
function Receives({ name, local }: { name: string | undefined; local: boolean }) {
  let heading = `What ${name ?? "this address"} receives`;
  let body: ReactNode = (
    <>
      <p>The first prompt of a session, for its title and branch name.</p>
      <p>The code changes, for commit messages and pull request titles.</p>
      <p>
        Keys and passwords Atelier recognises are taken out first. It goes straight from this
        computer, never through Atelier.
      </p>
    </>
  );
  if (local) {
    heading = "Nothing leaves this computer";
    body = (
      <p>
        This address is on your own computer. The model gets the first prompt of a session and the
        code changes, as any other service would.
      </p>
    );
  }
  return (
    <section aria-label={heading} className={styles.receives}>
      <h3>{heading}</h3>
      {body}
    </section>
  );
}

/** A service can have hundreds of models, so the list is searched. */
function ModelPicker({
  models,
  model,
  onModelChange,
}: {
  models: readonly string[];
  model: string;
  onModelChange: (model: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const shown = model === "" ? "Choose a model" : model;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            disabled={models.length === 0}
            aria-label={`Model: ${shown}`}
            className={cn(styles.picker)}
          />
        }
      >
        <span className={styles.chosen}>{shown}</span>
        <Icon icon={Choose} size={14} />
      </PopoverTrigger>
      <PopoverContent align="start" aria-label="Model" className={cn(styles.popover)}>
        <PickerMenu
          search="Find a model"
          empty="No models match."
          groups={[
            {
              value: "Models",
              items: models.map((item) => ({
                id: item,
                label: item,
                chosen: item === model,
                onChoose: () => {
                  onModelChange(item);
                  setOpen(false);
                },
              })),
            },
          ]}
        />
      </PopoverContent>
    </Popover>
  );
}

export interface RemoveTextGeneratorProps {
  open: boolean;
  name: string;
  /** who writes afterwards: "Claude" */
  agent: string;
  onRemove?: () => void;
  onCancel?: () => void;
}

/** Removing one: its key goes, and the agent writes again. */
export function RemoveTextGenerator({
  open,
  name,
  agent,
  onRemove,
  onCancel,
}: RemoveTextGeneratorProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Its key is taken out of the keychain. {agent} writes titles and commit messages again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant="ghost" onClick={onCancel}>
            Keep
          </AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onRemove}>
            Remove {name}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
