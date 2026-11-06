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
] as const;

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

export function LoginForm() {
  const t = useTranslations("login");
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<LoginError>();
  const [phase, setPhase] = useState<LoginPhase>("checking");
  const submitting = useRef(false);
  const busy = phase === "submitting" || phase === "redirecting";
  const [selectedEmail, setSelectedEmail] = useState<string | undefined>(
    demoAccounts[0].email,
  );
  const {
    formState: { errors },
    handleSubmit,
    register,
    setValue,
  } = useForm<LoginValues>({
    defaultValues: { email: demoAccounts[0].email, password: "support-demo" },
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
        <p aria-live="polite" className="login-session-status" role="status">
          <span aria-hidden="true" className="login-spinner" />
          {phase === "redirecting"
            ? t("redirectingToWorkspace")
            : t("sessionLoading")}
        </p>
      ) : phase === "session-error" ? (
        <section className="login-session">
          <p className="login-error" role="alert">
            {t(`errors.${authError ?? "sessionCheckFailed"}`)}
          </p>
          <Button
            className="login-submit"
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
          className="login-form"
          noValidate
          onSubmit={(event) => void handleSubmit(signIn)(event)}
        >
          {authError ? (
            <p className="login-error" role="alert">
              {t(`errors.${authError}`)}
            </p>
          ) : null}
          <div className="login-field">
            <label htmlFor="email">{t("emailLabel")}</label>
            <Input
              aria-describedby={emailError ? "email-error" : undefined}
              aria-invalid={emailError !== undefined}
              autoComplete="username"
              className="login-input"
              id="email"
              placeholder={t("emailPlaceholder")}
              type="email"
              {...register("email")}
              disabled={busy}
            />
            {emailError ? (
              <p className="login-field__error" id="email-error" role="alert">
                {emailError}
              </p>
            ) : null}
          </div>
          <div className="login-field">
            <label htmlFor="password">{t("passwordLabel")}</label>
            <div className="login-password">
              <Input
                aria-describedby={passwordError ? "password-error" : undefined}
                aria-invalid={passwordError !== undefined}
                autoComplete="current-password"
                className="login-input"
                id="password"
                placeholder={t("passwordPlaceholder")}
                type={showPassword ? "text" : "password"}
                {...register("password")}
                disabled={busy}
              />
              <Button
                aria-label={t(showPassword ? "hidePassword" : "showPassword")}
                className="login-password__toggle"
                disabled={busy}
                onClick={() => setShowPassword(!showPassword)}
                type="button"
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
                className="login-field__error"
                id="password-error"
                role="alert"
              >
                {passwordError}
              </p>
            ) : null}
            <p className="login-field__hint">{t("demoPasswordHint")}</p>
          </div>
          <Button className="login-submit" disabled={busy} type="submit">
            {busy ? (
              <span aria-hidden="true" className="login-spinner" />
            ) : null}
            {busy ? t("submitting") : t("submit")}
          </Button>
        </form>
      )}

      {phase === "ready" || phase === "submitting" ? (
        <section
          aria-labelledby="demo-accounts-heading"
          className="login-demo-accounts"
        >
          <div className="login-demo-accounts__heading">
            <h3 id="demo-accounts-heading">{t("demoAccountsHeading")}</h3>
          </div>
          <div className="login-demo-list">
            {demoAccounts.map((account) => (
              <Button
                aria-pressed={selectedEmail === account.email}
                className={`login-demo-account login-demo-account--${account.role} h-auto`}
                disabled={busy}
                key={account.email}
                onClick={() => selectDemoAccount(account.email)}
                type="button"
              >
                <span aria-hidden="true" className="login-demo-account__avatar">
                  {account.initial}
                </span>
                <span className="login-demo-account__meta">
                  <span className="login-demo-account__name">
                    {account.name}
                    <span className="login-demo-account__role">
                      {t(`roles.${account.role}`)}
                    </span>
                  </span>
                  <span className="login-demo-account__email">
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
