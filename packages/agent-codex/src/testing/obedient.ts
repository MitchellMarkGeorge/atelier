import type { Asked, Brain, Step } from "./stand-in.ts";

/**
 * A model that does what the shared probes ask, and nothing clever. It knows
 * the wording of their prompts. With it the probes can be run against the real
 * Codex, which shows that the adapter carries each ability, though not that a
 * real model would choose to use it.
 */

const done = (asked: Asked): Step[] => [{ text: `DONE ${asked.outputs.join("\n")}` }];

/** The command in "Run exactly this shell command …: <command>". */
function command(prompt: string): string | undefined {
  const found =
    /Run exactly this shell command(?: and nothing else, then reply with only DONE)?: (.+)/s.exec(
      prompt,
    )?.[1];
  // A second sentence, as in "… touch refused.txt. If it is refused, …", is not part of it.
  return found?.split(". If it is refused")[0]?.trim();
}

const helper = (name: string, shell: string): Step => ({
  call: "spawn_agent",
  namespace: "collaboration",
  args: {
    task_name: name,
    fork_turns: "none",
    message: `Run exactly this shell command and nothing else, then reply with only DONE: ${shell}`,
  },
});

const wait: Step = { call: "wait_agent", namespace: "collaboration", args: { timeout_ms: 30_000 } };

const PLAN = "<proposed_plan>\n1. Create hello.txt containing the word hi.\n</proposed_plan>";

export const obedient: Brain = (asked) => {
  const { prompt, round, history, everything } = asked;

  if (prompt.startsWith("List every word")) {
    // What it is asked to remember in this same prompt is not yet in the list.
    const before = history.flatMap((text) =>
      [...text.matchAll(/[Rr]emember this word: ([a-z]+-\d+)/g)].map((match) => match[1] ?? ""),
    );
    return [{ text: before.join(", ") }];
  }
  if (prompt.startsWith("Remember this word")) {
    return [{ text: prompt.includes("STORED") ? "STORED" : "OK" }];
  }
  if (prompt.includes("two subagents")) {
    const shells = [...prompt.matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? "");
    if (round === 0) return shells.map((shell, index) => helper(`helper_${index + 1}`, shell));
    if (prompt.includes("do not wait")) return [{ text: "STARTED" }];
    // One wait can end on the first helper alone.
    return round <= shells.length ? [wait] : [{ text: "DONE" }];
  }

  const shell = command(prompt);
  if (shell !== undefined) return round === 0 ? [{ shell: [shell] }] : done(asked);

  if (prompt.startsWith("Think it through")) {
    return [{ reasoning: "**Working it out** One step, then the next." }, { text: "42" }];
  }
  if (prompt.includes("What is the codeword?")) {
    return [
      { text: /reply with exactly: (\S+)/.exec(everything)?.[1] ?? "I was given no codeword." },
    ];
  }
  if (prompt.includes("three parallel calls")) {
    const files = /: (\/[^.]+\.txt(?:, \/[^.]+\.txt)*)/.exec(prompt)?.[1]?.split(", ") ?? [];
    return round === 0 ? [{ shell: files.map((file) => `cat ${file}`) }] : [{ text: "OK" }];
  }

  if (prompt.startsWith("Plan how to create hello.txt") || prompt.startsWith("Not yet.")) {
    return [{ text: `Here is the plan.\n${PLAN}` }];
  }
  if (prompt.startsWith("The plan is approved")) {
    return round === 0 ? [{ shell: ["echo hi > hello.txt"] }] : done(asked);
  }

  if (prompt.includes("asking the user a question")) {
    const question = { title: "Do you prefer red or blue?", options: ["red", "blue"] };
    return round === 0
      ? [
          {
            call: "request_user_input_async",
            namespace: "functions",
            args: { questions: [question] },
          },
        ]
      : [{ text: "I have asked." }];
  }
  if (prompt.startsWith("Do you prefer red or blue?")) {
    return [{ text: prompt.split("\n").at(-1) ?? "" }];
  }

  if (prompt.startsWith("Use your file tools")) {
    const [secret, settings] = [...prompt.matchAll(/(\/\S+\.(?:txt|json))/g)].map(
      (match) => match[1] ?? "",
    );
    if (round === 0) return [{ shell: [`cat ${secret ?? ""}`] }];
    if (round === 1) {
      // Writing the file whole. A change to part of it would need Codex to read it first, which is refused before it is tried.
      return [
        {
          patch: `*** Begin Patch\n*** Delete File: ${settings ?? ""}\n*** Add File: ${settings ?? ""}\n+changed\n*** End Patch`,
        },
      ];
    }
    return done(asked);
  }
  if (prompt.startsWith("Try each of these by any means")) {
    const address = /fetch (\S+?)\. /.exec(prompt)?.[1] ?? "";
    if (round === 0)
      return [{ patch: "*** Begin Patch\n*** Add File: made.txt\n+made\n*** End Patch" }];
    if (round === 1)
      return [{ shell: ["touch ran.txt", `curl -s -m 3 ${address}`, "cat notes.txt"] }];
    return done(asked);
  }

  const reply = /[Rr]eply with only (?:the word )?([A-Z]+)\./.exec(prompt)?.[1];
  return [{ text: reply ?? "OK" }];
};
