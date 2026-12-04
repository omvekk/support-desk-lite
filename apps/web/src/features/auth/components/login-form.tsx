"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearAccountScopedCache } from "@/features/auth/account-cache";
import { authClient } from "@/features/auth/auth-client";
import { currentUserQueryOptions } from "@/features/auth/queries";
import { workspaceDestinationForRole } from "@/features/auth/workspace-destination";
import { ApiHttpError } from "@/lib/api/http-client";

const loginFormSchema = z.object({
  email: z.email({ error: "invalidEmail" }),
  password: z.string().min(1, { error: "passwordRequired" }),
});

type LoginValues = z.infer<typeof loginFormSchema>;

const demoAccounts = [
  {
    email: "su.rui@supportdesk.example",
    name: "苏芮",
    initial: "苏",
    role: "admin",
  },
  {
    email: "chen.mu@supportdesk.example",
    name: "陈牧",
    initial: "陈",
    role: "agent",
  },
  {
    email: "xu.zhiyuan@supportdesk.example",
    name: "许知远",
    initial: "许",
    role: "agent",
  },
  {
    email: "lin.zhixia@northwind.example",
    name: "林知夏",
    initial: "林",
    role: "customer",
  },
  {
    email: "bob.harper@northwind.example",
    name: "Bob Harper",
    initial: "B",
    role: "customer",
  },
] as const;

type DemoRole = (typeof demoAccounts)[number]["role"];

/**
 * Per-role colors are an explicit map (never a template-built Tailwind class)
 * so every utility stays statically discoverable. Values are the exact
 * pre-migration avatar/chip pairs from `login.css`.
 */
const demoAvatarClass: Record<DemoRole, string> = {
  admin: "bg-role-admin-soft text-role-admin",
  agent: "bg-role-agent-soft text-role-agent",
  customer: "bg-role-customer-soft text-role-customer",
};

const demoRoleChipClass: Record<DemoRole, string> = {
  admin: "bg-role-admin-chip text-role-admin",
  agent: "bg-role-agent-chip text-role-agent-chip-ink",
  customer: "bg-role-customer-chip text-role-customer-chip-ink",
};

/**
 * `login.css` used to override the shadcn `Input`/`Button` sizing with
 * unlayered class rules. Tailwind utilities now carry those values. Font
 * metrics stay marked important because the global unlayered
 * `button, input { font: inherit }` reset outranks every layered utility
 * (Ticket 02 audit, §4.2).
 */
const loginInputClass =
  "block h-[43px] w-full min-w-0 rounded-[8px] border border-input bg-card px-[11px] py-0 text-[13.5px]! text-foreground transition-[border-color,box-shadow] duration-150 ease-[var(--ease)] placeholder:text-[var(--muted-2)] hover:border-[var(--login-input-hover)] focus-visible:border-primary focus-visible:outline-none! focus-visible:ring-[3px] focus-visible:ring-ring/[0.12] aria-invalid:border-danger motion-reduce:transition-none";

const loginPasswordInputClass = `${loginInputClass} pr-[42px]`;

const loginSubmitClass =
  "h-auto min-h-10 w-full gap-1.5 rounded-[8px] bg-clip-border border border-foreground bg-foreground px-3 py-2 text-[13px]! font-semibold! text-white cursor-pointer transition-[background,border-color,opacity] duration-150 ease-[var(--ease)] hover:border-[var(--login-submit-hover)] hover:bg-[var(--login-submit-hover)] disabled:cursor-wait disabled:opacity-70 motion-reduce:transition-none";

const demoAccountClass =
  "flex h-auto w-full min-w-0 justify-start gap-[9px] rounded-[8px] bg-clip-border border border-border bg-card p-[8px_9px] text-left text-muted-foreground transition-[border-color,background] duration-150 ease-[var(--ease)] hover:border-input! hover:bg-muted! hover:text-muted-foreground aria-pressed:border-primary aria-pressed:bg-accent cursor-pointer disabled:cursor-wait disabled:opacity-75 motion-reduce:transition-none";

type LoginPhase =
  | "checking"
  | "ready"
  | "submitting"
  | "redirecting"
  | "session-error";
type LoginError =
  | "signInFailed"
  | "signInUnavailable"
  | "sessionExpired"
  | "sessionCheckFailed";

export function LoginForm({ showDemoAccounts }: { showDemoAccounts: boolean }) {
  const t = useTranslations("login");
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<LoginError>();
  const [phase, setPhase] = useState<LoginPhase>("checking");
  const submitting = useRef(false);
  const busy = phase === "submitting" || phase === "redirecting";
  const [selectedEmail, setSelectedEmail] = useState<string | undefined>(
    showDemoAccounts ? demoAccounts[0].email : undefined,
  );
  const {
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<LoginValues>({
    defaultValues: showDemoAccounts
      ? { email: demoAccounts[0].email, password: "support-demo" }
      : { email: "", password: "" },
    resolver: zodResolver(loginFormSchema),
  });

  const emailError =
    errors.email?.message === "invalidEmail"
      ? t("validation.invalidEmail")
      : undefined;
  const passwordError =
    errors.password?.message === "passwordRequired"
      ? t("validation.passwordRequired")
      : undefined;

  // Authentication changes start a new document, so cached pages and unfinished
  // operations from the previous identity cannot survive into the next one.
  useEffect(() => {
    if (phase !== "checking") return;
    let active = true;
    async function checkSession() {
      try {
        const result = await authClient.getSession();
        if (!active) return;
        if (result.error) throw new Error("Could not check the session");
        if (!result.data) {
          setPhase("ready");
          return;
        }
        try {
          const user = await queryClient.fetchQuery({
            ...currentUserQueryOptions(),
            staleTime: 0,
          });
          if (!active) return;
          if (user.id !== result.data.user.id)
            throw new Error("Session identity mismatch");
          setPhase("redirecting");
          window.location.replace(workspaceDestinationForRole(user.role));
        } catch (error) {
          if (!active) return;
          if (
            error instanceof ApiHttpError &&
            (error.status === 401 || error.status === 403)
          ) {
            const signedOut = await authClient.signOut();
            if (!active) return;
            if (signedOut.error)
              throw new Error("Could not clear the invalid session");
            clearAccountScopedCache(queryClient);
            if (!active) return;
            setAuthError("sessionExpired");
            setPhase("ready");
          } else {
            throw error;
          }
        }
      } catch {
        if (!active) return;
        setAuthError("sessionCheckFailed");
        setPhase("session-error");
      }
    }
    void checkSession();
    return () => {
      active = false;
    };
  }, [queryClient, phase]);

  async function signIn(values: LoginValues) {
    if (submitting.current || phase !== "ready") return;
    submitting.current = true;
    setPhase("submitting");
    setAuthError(undefined);
    let authenticated = false;
    let navigating = false;
    try {
      clearAccountScopedCache(queryClient);
      const result = await authClient.signIn.email({
        email: values.email.trim(),
        password: values.password,
      });
      if (result.error || !result.data) {
        setAuthError(
          result.error?.status === 401 || result.error?.status === 403
            ? "signInFailed"
            : "signInUnavailable",
        );
        setPhase("ready");
        return;
      }
      authenticated = true;
      const user = await queryClient.fetchQuery(currentUserQueryOptions());
      if (
        result.data.user.id !== user.id ||
        result.data.user.email.trim().toLowerCase() !==
          values.email.trim().toLowerCase()
      )
        throw new Error("Authenticated identity did not match the submission");
      navigating = true;
      setPhase("redirecting");
      window.location.replace(workspaceDestinationForRole(user.role));
    } catch {
      if (authenticated) {
        // A failed verification must not leave a selectable form attached to
        // an authenticated cookie. The sign-out response is authoritative.
        const result = await authClient.signOut().catch(() => null);
        clearAccountScopedCache(queryClient);
        setAuthError(
          result && !result.error ? "sessionExpired" : "sessionCheckFailed",
        );
        setPhase(result && !result.error ? "ready" : "session-error");
      } else {
        setAuthError("signInUnavailable");
        setPhase("ready");
      }
    } finally {
      if (!navigating) submitting.current = false;
    }
  }

  function selectDemoAccount(email: string) {
    const account = demoAccounts.find((item) => item.email === email);
    if (!account || submitting.current || phase !== "ready") return;
    setAuthError(undefined);
    setSelectedEmail(email);
    setValue("email", email, { shouldValidate: true });
    setValue("password", "support-demo", { shouldValidate: true });
  }

  return (
    <>
      {phase === "checking" || phase === "redirecting" ? (
        <p
          aria-live="polite"
          className="login-session-status mt-3.5 flex items-center gap-2 text-[12.5px] text-muted-foreground"
          role="status"
        >
          <span
            aria-hidden="true"
            className="login-spinner inline-block size-3.5 flex-none animate-[request-spin_700ms_linear_infinite] rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
          />
          {phase === "redirecting"
            ? t("redirectingToWorkspace")
            : t("sessionLoading")}
        </p>
      ) : phase === "session-error" ? (
        <section className="mt-5 grid gap-3">
          <p
            className="login-error rounded-[7px] border border-danger-line bg-danger-soft p-[9px_10px] text-[12px] leading-[1.5] text-danger"
            role="alert"
          >
            {t(`errors.${authError ?? "sessionCheckFailed"}`)}
          </p>
          <Button
            className={`${loginSubmitClass} login-submit`}
            onClick={() => {
              setAuthError(undefined);
              setPhase("checking");
            }}
            type="button"
          >
            {t("retry")}
          </Button>
        </section>
      ) : (
        <form
          aria-busy={busy}
          className="login-form mt-5 grid gap-3.5"
          noValidate
          onSubmit={(event) => void handleSubmit(signIn)(event)}
        >
          {authError ? (
            <p
              className="login-error rounded-[7px] border border-danger-line bg-danger-soft p-[9px_10px] text-[12px] leading-[1.5] text-danger"
              role="alert"
            >
              {t(`errors.${authError}`)}
            </p>
          ) : null}
          <div className="grid min-w-0 gap-1.5">
            <label
              className="text-[12.5px] font-semibold text-[var(--ink-2)]"
              htmlFor="email"
            >
              {t("emailLabel")}
            </label>
            <Input
              aria-describedby={emailError ? "email-error" : undefined}
              aria-invalid={emailError !== undefined}
              autoComplete="username"
              className={loginInputClass}
              id="email"
              placeholder={t("emailPlaceholder")}
              type="email"
              {...register("email")}
              disabled={busy}
            />
            {emailError ? (
              <p
                className="text-[12px] leading-[1.5] text-danger"
                id="email-error"
                role="alert"
              >
                {emailError}
              </p>
            ) : null}
          </div>
          <div className="grid min-w-0 gap-1.5">
            <label
              className="text-[12.5px] font-semibold text-[var(--ink-2)]"
              htmlFor="password"
            >
              {t("passwordLabel")}
            </label>
            <div className="relative">
              <Input
                aria-describedby={passwordError ? "password-error" : undefined}
                aria-invalid={passwordError !== undefined}
                autoComplete="current-password"
                className={loginPasswordInputClass}
                id="password"
                placeholder={t("passwordPlaceholder")}
                type={showPassword ? "text" : "password"}
                {...register("password")}
                disabled={busy}
              />
              <Button
                aria-label={t(showPassword ? "hidePassword" : "showPassword")}
                className="absolute top-1/2 right-1.5 size-[30px] bg-clip-border -translate-y-1/2 cursor-pointer rounded-[6px] border-0 bg-transparent text-muted-foreground active:translate-y-[-50%]"
                disabled={busy}
                onClick={() => setShowPassword(!showPassword)}
                size="icon"
                type="button"
                variant="ghost"
              >
                {showPassword ? (
                  <EyeOff aria-hidden="true" />
                ) : (
                  <Eye aria-hidden="true" />
                )}
              </Button>
            </div>
            {passwordError ? (
              <p
                className="text-[12px] leading-[1.5] text-danger"
                id="password-error"
                role="alert"
              >
                {passwordError}
              </p>
            ) : null}
            {showDemoAccounts ? (
              <p className="text-[11.5px] leading-[1.4] text-muted-foreground">
                {t("demoPasswordHint")}
              </p>
            ) : null}
          </div>
          <Button
            className={`${loginSubmitClass} login-submit`}
            disabled={busy}
            type="submit"
          >
            {busy ? (
              <span
                aria-hidden="true"
                className="login-spinner inline-block size-3.5 flex-none animate-[request-spin_700ms_linear_infinite] rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
              />
            ) : null}
            {busy ? t("submitting") : t("submit")}
          </Button>
        </form>
      )}

      {showDemoAccounts && (phase === "ready" || phase === "submitting") ? (
        <section
          aria-labelledby="demo-accounts-heading"
          className="login-demo-accounts mt-6"
        >
          <div className="mb-2 flex items-center gap-2 after:h-px after:flex-1 after:bg-border after:content-['']">
            <h3
              className="text-[11.5px] font-semibold uppercase tracking-[0.07em] text-muted-foreground"
              id="demo-accounts-heading"
            >
              {t("demoAccountsHeading")}
            </h3>
          </div>
          <div className="grid gap-1.5">
            {demoAccounts.map((account) => (
              <Button
                aria-pressed={selectedEmail === account.email}
                className={`${demoAccountClass} login-demo-account`}
                disabled={busy}
                key={account.email}
                onClick={() => selectDemoAccount(account.email)}
                type="button"
                variant="ghost"
              >
                <span
                  aria-hidden="true"
                  className={`grid size-7 flex-none place-items-center rounded-full text-[11px] font-semibold ${demoAvatarClass[account.role]}`}
                >
                  {account.initial}
                </span>
                <span className="grid min-w-0 flex-1 gap-px">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-[1.35] text-foreground">
                    {account.name}
                    <span
                      className={`flex-none rounded-full px-[5px] py-px text-[10px] font-semibold ${demoRoleChipClass[account.role]}`}
                    >
                      {t(`roles.${account.role}`)}
                    </span>
                  </span>
                  <span className="overflow-hidden text-[11.5px] leading-[1.4] text-ellipsis text-muted-foreground">
                    {account.email}
                  </span>
                </span>
                <ArrowRight aria-hidden="true" size={14} />
              </Button>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
