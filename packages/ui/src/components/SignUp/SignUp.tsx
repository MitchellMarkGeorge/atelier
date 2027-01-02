import { useEffect, useRef, useState } from "react";
import { cn } from "../../lib/cn.ts";
import { Button } from "../Button/index.ts";
import { Field, FieldDescription, FieldError, FieldLabel } from "../Field/index.ts";
import { Icon } from "../Icon/index.ts";
import { Desktop, Email, Share } from "../Icon/icons.ts";
import { Input } from "../Input/index.ts";
import { StatusDot } from "../StatusDot/index.ts";
import { SetupLayout } from "../YourAgents/index.ts";
import { SERVICE_NAME, ServiceMark, type AccountService } from "./ServiceMark.tsx";
import { SharedSessionPicture } from "./SharedSessionPicture.tsx";
import styles from "./SignUp.module.css";

const CREATES = "If you are new, this creates your account. If not, it signs you in.";

export interface SignUpProps {
  /** opens the service's page in the browser. `FinishInBrowser` comes next */
  onService?: (service: AccountService) => void;
  /** `SignUpWithEmail` comes next */
  onEmail?: () => void;
  /** goes on without an account */
  onSkip?: () => void;
  onBack?: () => void;
  /** the browser could not be opened: why, and what to do */
  error?: string;
}

/**
 * An account, offered on its own screen and never required: three ways to have one, Skip for
 * now, and what one adds. It comes between the welcome and your agents. The same screen signs
 * up and signs in, so nobody has to know which they need.
 */
export function SignUp({ onService, onEmail, onSkip, onBack, error }: SignUpProps) {
  return (
    <SetupLayout
      heading="Sign up or log in"
      lead={CREATES}
      picture={<SharedSessionPicture />}
      {...(onBack === undefined ? {} : { onBack })}
    >
      <div className={styles.ways}>
        <Button size="lg" onClick={() => onService?.("github")}>
          <ServiceMark service="github" />
          Continue with GitHub
        </Button>
        <Button size="lg" variant="outline" onClick={() => onService?.("google")}>
          <ServiceMark service="google" />
          Continue with Google
        </Button>
        <Button size="lg" variant="outline" onClick={onEmail}>
          <Icon icon={Email} />
          Continue with email
        </Button>
        <Button size="lg" variant="ghost" onClick={onSkip}>
          Skip for now
        </Button>
        {error !== undefined && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
      <div className={styles.adds}>
        <h2 className={styles.quiet}>An account adds</h2>
        <ul className={styles.list}>
          <li>
            <Icon icon={Share} />
            Sharing a session, and review with other people
          </li>
          <li>
            <Icon icon={Desktop} />
            Joining sessions other people share with you
          </li>
        </ul>
        <p className={styles.quiet}>
          Everything else works without one. You can sign up later, from Share or Settings.
        </p>
      </div>
    </SetupLayout>
  );
}

export interface FinishInBrowserProps {
  /** the service whose page is open */
  service: AccountService;
  onOpenAgain?: () => void;
  /** the code the browser shows when it cannot open the app again */
  onCode?: (code: string) => void;
  /** the pasted code is being looked at */
  checking?: boolean;
  /** the code was not taken: why, and what to do */
  error?: string;
  onSkip?: () => void;
  onBack?: () => void;
}

/**
 * Waiting for the browser. The app moves on by itself when it is opened again from there. A
 * code from the browser is the other way, for a computer where that link does not work.
 */
export function FinishInBrowser({
  service,
  onOpenAgain,
  onCode,
  checking = false,
  error,
  onSkip,
  onBack,
}: FinishInBrowserProps) {
  const [code, setCode] = useState("");
  const name = SERVICE_NAME[service];
  return (
    <SetupLayout
      heading="Finish in your browser"
      lead={`${name} is open there. ${CREATES}`}
      picture={<SharedSessionPicture />}
      actions={
        <Button variant="outline" onClick={onSkip}>
          Skip for now
        </Button>
      }
      {...(onBack === undefined ? {} : { onBack })}
    >
      <p className={styles.waiting}>
        <span role="status" className={styles.state}>
          <StatusDot state="working" />
          Waiting for {name}
        </span>
        <Button variant="ghost" size="sm" onClick={onOpenAgain}>
          Open the browser again
        </Button>
      </p>
      <form
        className={styles.adds}
        onSubmit={(event) => {
          event.preventDefault();
          if (code.trim() !== "" && !checking) onCode?.(code.trim());
        }}
      >
        <Field invalid={error !== undefined}>
          <FieldLabel className={cn(styles.question)}>
            Nothing happened after signing in?
          </FieldLabel>
          <div className={styles.beside}>
            <Input
              value={code}
              placeholder="Paste the code from the browser"
              autoComplete="off"
              spellCheck={false}
              readOnly={checking}
              onChange={(event) => setCode(event.target.value)}
            />
            <Button type="submit" variant="secondary" busy={checking} disabled={code.trim() === ""}>
              {checking ? "Checking" : "Use code"}
            </Button>
          </div>
          {error !== undefined && <FieldError>{error}</FieldError>}
        </Field>
      </form>
    </SetupLayout>
  );
}

export interface SignUpWithEmailProps {
  onSubmit?: (email: string) => void;
  /** the code is on its way */
  sending?: boolean;
  /** it could not be sent: why, and what to do */
  error?: string;
  onBack?: () => void;
}

/** The address to send a code to. There is no password. */
export function SignUpWithEmail({
  onSubmit,
  sending = false,
  error,
  onBack,
}: SignUpWithEmailProps) {
  const [email, setEmail] = useState("");
  const field = useFocusOnOpen();
  return (
    <SetupLayout
      heading="Continue with email"
      lead="We send you a code to type here. There is no password to make up."
      picture={<SharedSessionPicture />}
      {...(onBack === undefined ? {} : { onBack })}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (!sending) onSubmit?.(email.trim());
        }}
      >
        <Field invalid={error !== undefined}>
          <FieldLabel>Email</FieldLabel>
          <Input
            ref={field}
            type="email"
            required
            value={email}
            autoComplete="email"
            readOnly={sending}
            onChange={(event) => setEmail(event.target.value)}
          />
          {error !== undefined && <FieldError>{error}</FieldError>}
        </Field>
        <Button type="submit" size="lg" busy={sending} disabled={email.trim() === ""}>
          {sending ? "Sending" : "Send me a code"}
        </Button>
      </form>
    </SetupLayout>
  );
}

export interface EnterEmailCodeProps {
  /** where the code went */
  email: string;
  onSubmit?: (code: string) => void;
  checking?: boolean;
  /** wrong, or too old */
  error?: string;
  onSendAgain?: () => void;
  /** a second code has gone out */
  sentAgain?: boolean;
  /** to another address */
  onBack?: () => void;
}

/** The code from the email. The whole of it can be pasted, and the system can fill it in. */
export function EnterEmailCode({
  email,
  onSubmit,
  checking = false,
  error,
  onSendAgain,
  sentAgain = false,
  onBack,
}: EnterEmailCodeProps) {
  const [code, setCode] = useState("");
  const field = useFocusOnOpen();
  return (
    <SetupLayout
      heading="Check your email"
      lead={
        <>
          We sent a code to <strong className={styles.address}>{email}</strong>.
        </>
      }
      picture={<SharedSessionPicture />}
      {...(onBack === undefined ? {} : { onBack })}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (code !== "" && !checking) onSubmit?.(code);
        }}
      >
        <Field invalid={error !== undefined}>
          <FieldLabel>Code</FieldLabel>
          <Input
            ref={field}
            value={code}
            inputMode="numeric"
            autoComplete="one-time-code"
            spellCheck={false}
            readOnly={checking}
            className={cn(styles.code)}
            // codes are often written in two halves, and copied with the space
            onChange={(event) => setCode(event.target.value.replaceAll(/\s/g, ""))}
          />
          {error === undefined ? (
            <FieldDescription role="status">
              {sentAgain
                ? "We sent another code. Only the newest one works."
                : "Not there? Look in spam too."}
            </FieldDescription>
          ) : (
            <FieldError>{error}</FieldError>
          )}
        </Field>
        <Button type="submit" size="lg" busy={checking} disabled={code === ""}>
          {checking ? "Checking" : "Continue"}
        </Button>
        <Button variant="ghost" onClick={onSendAgain}>
          Send another code
        </Button>
      </form>
    </SetupLayout>
  );
}

/** The screens change in place, and the button that was pressed is gone, so the field takes focus. */
function useFocusOnOpen() {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);
  return field;
}
