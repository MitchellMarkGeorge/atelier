import type { ComponentProps, ReactNode } from "react";
import { Field as BaseField } from "@base-ui/react/field";
import { Input as BaseInput } from "@base-ui/react/input";
import { cn, mergeClassName } from "../../lib/cn.ts";
import { Icon } from "../Icon/index.ts";
import { Problem } from "../Icon/icons.ts";
import styles from "./Input.module.css";

export type InputProps = BaseInput.Props;

/**
 * A single line of text: names, emails, search, keys. Put it in a `Field`, which gives it its
 * visible label; the outline alone does not identify a field.
 */
export function Input({ className, ...props }: InputProps) {
  return (
    <BaseInput
      data-slot="input"
      className={mergeClassName(cn(styles.control, styles.input), className)}
      {...props}
    />
  );
}

export interface InputGroupProps extends ComponentProps<"div"> {
  /** before the text, inside the outline: an icon or a few characters ("https://") */
  leading?: ReactNode;
  /** after the text, inside the outline: icon buttons, or a shortcut */
  trailing?: ReactNode;
}

/**
 * An `Input` with something before or after it inside the same outline:
 * `<InputGroup leading={<Icon icon={Search} />}><Input /></InputGroup>`.
 */
export function InputGroup({ leading, trailing, className, children, ...props }: InputGroupProps) {
  return (
    <div data-slot="input-group" className={cn(styles.control, styles.group, className)} {...props}>
      {leading !== undefined && <span className={styles.addon}>{leading}</span>}
      {children}
      {trailing !== undefined && <span className={styles.trailing}>{trailing}</span>}
    </div>
  );
}

export interface FieldProps extends Omit<BaseField.Root.Props, "children"> {
  /** the visible label above the control. Every field has one */
  label: ReactNode;
  /** a line under the control, in the secondary colour */
  hint?: ReactNode;
  /**
   * What is wrong and how to fix it ("Add the part after the @"). It takes the hint's place,
   * marks the control invalid and is announced when it appears.
   */
  error?: ReactNode;
  children: ReactNode;
}

/** A label over a control, with a hint or an error under it. */
export function Field({ label, hint, error, invalid, className, children, ...props }: FieldProps) {
  const hasError = error !== undefined && error !== null && error !== false;
  return (
    <BaseField.Root
      data-slot="field"
      invalid={invalid ?? hasError}
      className={mergeClassName(styles.field, className)}
      {...props}
    >
      <BaseField.Label className={styles.label}>{label}</BaseField.Label>
      {children}
      {hasError ? (
        <BaseField.Error match role="alert" className={styles.error}>
          <Icon icon={Problem} size={14} />
          <span>{error}</span>
        </BaseField.Error>
      ) : (
        hint !== undefined && (
          <BaseField.Description className={styles.hint}>{hint}</BaseField.Description>
        )
      )}
    </BaseField.Root>
  );
}
