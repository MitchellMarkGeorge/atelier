import type { ComponentProps } from "react";
import { Field as FieldPrimitive } from "@base-ui/react/field";
import { cva, type VariantProps } from "class-variance-authority";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { Problem } from "../Icon/icons.ts";
import styles from "./Field.module.css";

/** A label on its own. Inside a `Field` use `FieldLabel`, which finds its control itself. */
export function Label({ className, ...props }: ComponentProps<"label">) {
  // the caller gives it `htmlFor`, or puts the control inside it
  // oxlint-disable-next-line jsx-a11y/label-has-associated-control
  return <label data-slot="label" className={cn(styles.label, className)} {...props} />;
}

/** Several fields that belong together, under a `FieldLegend`. */
export function FieldSet({ className, ...props }: ComponentProps<"fieldset">) {
  return <fieldset data-slot="field-set" className={cn(styles.set, className)} {...props} />;
}

export function FieldLegend({ className, ...props }: ComponentProps<"legend">) {
  return <legend data-slot="field-legend" className={cn(styles.legend, className)} {...props} />;
}

/** A column of fields, 16px apart. */
export function FieldGroup({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="field-group" className={cn(styles.group, className)} {...props} />;
}

const fieldVariants = cva(styles.field, {
  variants: {
    /** `vertical`: the label above the control. `horizontal`: beside it, as a switch or checkbox has it */
    orientation: {
      vertical: styles.vertical,
      horizontal: styles.horizontal,
    },
  },
  defaultVariants: { orientation: "vertical" },
});

export type FieldProps = FieldPrimitive.Root.Props & VariantProps<typeof fieldVariants>;

/**
 * A label over a control, with a description or an error under it:
 *
 *     <Field invalid>
 *       <FieldLabel>Invite by email</FieldLabel>
 *       <Input type="email" />
 *       <FieldError>Add the part after the @.</FieldError>
 *     </Field>
 *
 * The parts are shadcn/ui's. Unlike shadcn's, the field links the label, the description and
 * the error to its control itself, and `invalid` and `disabled` reach the control from here.
 */
export function Field({ className, orientation = "vertical", ...props }: FieldProps) {
  return (
    <FieldPrimitive.Root
      data-slot="field"
      data-orientation={orientation}
      className={mergeClassName(fieldVariants({ orientation }), className)}
      {...props}
    />
  );
}

/** The visible label. Every field has one. */
export function FieldLabel({ className, ...props }: FieldPrimitive.Label.Props) {
  return (
    <FieldPrimitive.Label
      data-slot="field-label"
      className={mergeClassName(styles.label, className)}
      {...props}
    />
  );
}

/** A line under the control, in the secondary colour. */
export function FieldDescription({ className, ...props }: FieldPrimitive.Description.Props) {
  return (
    <FieldPrimitive.Description
      data-slot="field-description"
      className={mergeClassName(styles.description, className)}
      {...props}
    />
  );
}

/**
 * What is wrong and how to fix it ("Add the part after the @"). It takes the description's
 * place, and is announced when it appears. It shows whenever it is rendered; pass `match` to
 * tie it to one of the browser's own validity checks instead.
 */
export function FieldError({
  className,
  match = true,
  children,
  ...props
}: FieldPrimitive.Error.Props) {
  return (
    <FieldPrimitive.Error
      role="alert"
      data-slot="field-error"
      match={match}
      className={mergeClassName(styles.error, className)}
      {...props}
    >
      <Icon icon={Problem} size={14} />
      <span>{children}</span>
    </FieldPrimitive.Error>
  );
}
