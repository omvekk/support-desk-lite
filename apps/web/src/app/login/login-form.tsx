"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearAccountScopedCache } from "@/lib/account-cache";
import { authClient } from "@/lib/auth-client";
import { currentUserQueryOptions } from "@/lib/current-user-query";
import { workspaceDestinationForRole } from "@/lib/workspace-destination";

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

export function LoginForm() {
  const t = useTranslations("login");
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const router = useRouter();
  const {
    data: session,
    isPending: sessionPending,
    refetch,
  } = authClient.useSession();
  const currentUser = useQuery({
    ...currentUserQueryOptions(),
    enabled: Boolean(session),
    refetchOnMount: "always",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const navigationStarted = useRef(false);
  const sessionRecoveryStarted = useRef(false);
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

  const currentIdentityMatches = Boolean(
    session && currentUser.data?.id === session.user.id,
  );
  const currentIdentityIsInvalid = Boolean(
    session &&
      !currentUser.isFetching &&
      currentUser.data &&
      currentUser.data.id !== session.user.id,
  );
  const sessionNeedsRecovery = currentUser.isError || currentIdentityIsInvalid;

  const navigateToWorkspace = useCallback(
    (role: NonNullable<typeof currentUser.data>["role"]) => {
      if (navigationStarted.current) return;
      navigationStarted.current = true;
      setBusy(true);
      router.replace(workspaceDestinationForRole(role));
    },
    [router],
  );

  const recoverInvalidSession = useCallback(async () => {
    submitting.current = true;
    setBusy(true);
    setAuthError(undefined);
    try {
      await clearAccountScopedCache(queryClient);
      const result = await authClient.signOut();
      if (result.error) {
        setAuthError(t("errors.signOutFailed"));
        return;
      }
      await refetch();
      setSelectedEmail(undefined);
      setAuthError(t("errors.sessionExpired"));
    } catch {
      setAuthError(t("errors.signOutFailed"));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }, [queryClient, refetch, t]);

  useEffect(() => {
    if (pathname !== "/login" || sessionPending || session) return;
    submitting.current = false;
    navigationStarted.current = false;
    sessionRecoveryStarted.current = false;
    setBusy(false);
  }, [pathname, session, sessionPending]);

  useEffect(() => {
    if (!session || submitting.current) {
      if (!session) sessionRecoveryStarted.current = false;
      return;
    }
    if (session && currentUser.data?.id === session.user.id) {
      navigateToWorkspace(currentUser.data.role);
    }
  }, [currentUser.data, navigateToWorkspace, session]);

  useEffect(() => {
    if (!session || !sessionNeedsRecovery || submitting.current) return;
    if (sessionRecoveryStarted.current) return;
    sessionRecoveryStarted.current = true;
    void recoverInvalidSession();
  }, [recoverInvalidSession, session, sessionNeedsRecovery]);

  async function signIn(values: LoginValues) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setAuthError(undefined);
    let authenticated = false;
    try {
      const result = await authClient.signIn.email({
        email: values.email.trim(),
        password: values.password,
      });
      if (result.error) {
        setAuthError(t("errors.signInFailed"));
        return;
      }
      authenticated = true;
      await clearAccountScopedCache(queryClient);
      await refetch();
      const user = await queryClient.fetchQuery(currentUserQueryOptions());
      const refreshedSession = await authClient.getSession();
      if (
        !refreshedSession.data ||
        refreshedSession.data.user.id !== user.id ||
        refreshedSession.data.user.email.trim().toLowerCase() !==
          values.email.trim().toLowerCase()
      ) {
        throw new Error("Authenticated identity did not match the submission");
      }
      setSelectedEmail(undefined);
      navigateToWorkspace(user.role);
    } catch {
      if (authenticated) {
        try {
          await clearAccountScopedCache(queryClient);
          await authClient.signOut();
          await refetch();
        } catch {
          // Keep the actionable session-recovery state below.
        }
        setAuthError(t("errors.sessionExpired"));
      } else {
        setAuthError(t("errors.signInFailed"));
      }
    } finally {
      if (!navigationStarted.current) {
        submitting.current = false;
        setBusy(false);
      }
    }
  }

  function selectDemoAccount(email: string) {
    const account = demoAccounts.find((item) => item.email === email);
    if (!account || submitting.current) return;

    setAuthError(undefined);
    setSelectedEmail(email);
    setValue("email", email, { shouldValidate: true });
    setValue("password", "support-demo", { shouldValidate: true });
  }

  return (
    <>
      {sessionPending ||
      (session &&
        (busy || (!currentUser.isError && !currentIdentityIsInvalid))) ? (
        <p aria-live="polite" className="login-session-status" role="status">
          <span aria-hidden="true" className="login-spinner" />
          {currentIdentityMatches
            ? t("redirectingToWorkspace")
            : t("sessionLoading")}
        </p>
      ) : session && sessionNeedsRecovery ? (
        <section aria-busy={busy} className="login-session">
          <p className="login-error" role="alert">
            {authError ?? t("errors.sessionExpired")}
          </p>
          <Button
            className="login-submit"
            disabled={busy}
            onClick={() => void recoverInvalidSession()}
            type="button"
          >
            {busy ? (
              <span aria-hidden="true" className="login-spinner" />
            ) : null}
            {busy ? t("signingOut") : t("signOut")}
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
              {authError}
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

      {!session && !sessionPending ? (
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
                disabled={busy || sessionPending}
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
