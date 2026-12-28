import { useState, type ComponentProps, type ReactNode } from "react";
import { formatDuration } from "../../lib/time.ts";
import { StreamCaret } from "../Markdown/index.ts";
import { TimelineStep } from "../TimelineStep/index.ts";

export interface ReasoningProps extends Omit<ComponentProps<"div">, "children"> {
  /** the thought, or the agent's summary of it. Leave it out when the provider redacts it */
  children?: ReactNode;
  /** what it was about, once known: "about the mini-cart layout" */
  topic?: string;
  /** how long the agent thought, or has been thinking */
  durationMs: number;
  /** the agent is thinking now: the row reads "Thinking" and the text streams */
  live?: boolean;
}

/**
 * The agent's thinking as a step, so people can follow why without it crowding out what was
 * done. It is a TimelineStep that opens by itself while live and closes when the thinking
 * ends, unless the reader opened or closed it by hand. A thought the provider redacts is a row
 * with no body and no chevron. Streaming thought is not announced: the turn's final message is.
 */
export function Reasoning({ children, topic, durationMs, live = false, ...props }: ReasoningProps) {
  // the reader's own choice, once they make one, outlasts the agent's
  const [chosen, setChosen] = useState<boolean>();
  const redacted = children === undefined || children === null || children === "";
  return (
    <TimelineStep
      data-slot="reasoning"
      kind="thought"
      verb={live ? "Thinking" : "Thought"}
      {...(topic === undefined ? {} : { target: topic })}
      meta={formatDuration(durationMs)}
      state={live ? "live" : "done"}
      prose
      open={chosen ?? live}
      onOpenChange={setChosen}
      {...props}
    >
      {redacted ? undefined : (
        <>
          {children}
          {live && <StreamCaret />}
        </>
      )}
    </TimelineStep>
  );
}
