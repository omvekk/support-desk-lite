"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearAccountScopedCache } from "@/lib/account-cache";
import { authClient } from "@/lib/auth-client";
import { currentUserQueryOptions } from "@/lib/current-user-query";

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

function destinationForRole(role: string): string {
  return role === "customer" ? "/portal/tickets" : "/desk/tickets";
}

export function LoginForm() {
  const t = useTranslations("login");
  const queryClient = useQueryClient();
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

  async function navigateForCurrentUser() {
    const user = await queryClient.fetchQuery(currentUserQueryOptions());
    router.replace(destinationForRole(user.role));
  }

  async function signIn(values: LoginValues) {
    setBusy(true);
    setAuthError(undefined);
    try {
      const result = await authClient.signIn.email({
        email: values.email.trim(),
        password: values.password,
      });
      if (result.error) {
        setAuthError(t("errors.signInFailed"));
        return;
      }
      await refetch();
      await navigateForCurrentUser();
    } catch {
      setAuthError(t("errors.signInFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function switchAccount(email: string) {
    const account = demoAccounts.find((item) => item.email === email);
    if (!account || busy) return;

    setAuthError(undefined);
    setSelectedEmail(email);
    setValue("email", email, { shouldValidate: true });
    setValue("password", "support-demo", { shouldValidate: true });
    if (!session) return;

    setBusy(true);
    try {
      if (session.user.email === email) {
        await navigateForCurrentUser();
        return;
      }

      const signedOut = await authClient.signOut();
      if (signedOut.error) throw new Error("Sign-out failed");
      await clearAccountScopedCache(queryClient);
      await refetch();

      const signedIn = await authClient.signIn.email({
        email: account.email,
        password: "support-demo",
      });
      if (signedIn.error) throw new Error("Sign-in failed");
      await refetch();
      await navigateForCurrentUser();
    } catch {
      setAuthError(t("errors.signInFailed"));
      await clearAccountScopedCache(queryClient);
      await refetch();
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setAuthError(undefined);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setAuthError(t("errors.signOutFailed"));
        return;
      }
      await clearAccountScopedCache(queryClient);
      await refetch();
      setSelectedEmail(undefined);
    } catch {
      setAuthError(t("errors.signOutFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {sessionPending ? (
        <p aria-live="polite" className="login-session-status" role="status">
          {t("sessionLoading")}
        </p>
      ) : session ? (
        <section
          aria-label={t("signedInAs", { email: session.user.email })}
          className="login-session"
        >
          <p className="login-session__identity">
            {currentUser.data
              ? t("currentAccount", {
                  name: currentUser.data.name,
                  role: t(`roles.${currentUser.data.role}`),
                })
              : t("signedInAs", { email: session.user.email })}
          </p>
          {currentUser.isError ? (
            <p className="login-error" role="alert">
              {t("errors.sessionExpired")}
            </p>
          ) : null}
          {authError ? (
            <p className="login-error" role="alert">
              {authError}
            </p>
          ) : null}
          <Button
            className="login-submit"
            disabled={busy || !currentUser.data}
            onClick={() => void navigateForCurrentUser()}
            type="button"
          >
            {t("continueToWorkspace")}
          </Button>
          <Button
            className="login-secondary"
            disabled={busy}
            onClick={() => void signOut()}
            type="button"
          >
            {busy ? t("signingOut") : t("signOut")}
          </Button>
        </section>
      ) : (
        <form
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
              />
              <Button
                aria-label={t(showPassword ? "hidePassword" : "showPassword")}
                className="login-password__toggle"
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
            {busy ? t("submitting") : t("submit")}
          </Button>
        </form>
      )}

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
              aria-pressed={
                session
                  ? session.user.email === account.email
                  : selectedEmail === account.email
              }
              className={`login-demo-account login-demo-account--${account.role} h-auto`}
              disabled={busy}
              key={account.email}
              onClick={() => void switchAccount(account.email)}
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
    </>
  );
}
