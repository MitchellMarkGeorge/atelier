import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { Mention } from "../Message/index.ts";

/** A mention in the composer is the same `Mention` a sent message shows. */
export function MentionView({ node }: ReactNodeViewProps) {
  return <Mention render={<NodeViewWrapper as="span" />}>@{String(node.attrs.label)}</Mention>;
}
