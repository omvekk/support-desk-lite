"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";

const loginFormSchema = z.object({
  email: z.email({ error: "invalidEmail" }),
  password: z.string().min(1, { error: "passwordRequired" }),
});

type LoginValues = z.infer<typeof loginFormSchema>;

export function LoginForm() {
  const t = useTranslations("login");
  const {
    data: session,
    isPending: sessionPending,
    refetch,
  } = authClient.useSession();
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | undefined>();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<LoginValues>({
    defaultValues: { email: "", password: "" },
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

  async function signIn(values: LoginValues) {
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
    } catch {
      setAuthError(t("errors.signInFailed"));
    }
  }

  async function signOut() {
    setIsSigningOut(true);
    setAuthError(undefined);
    try {
      const result = await authClient.signOut();
      if (result.error) {
        setAuthError(t("errors.signOutFailed"));
        return;
      }
      await refetch();
    } catch {
      setAuthError(t("errors.signOutFailed"));
    } finally {
      setIsSigningOut(false);
    }
  }

  if (session) {
    return (
      <section
        aria-label={t("signedInAs", { email: session.user.email })}
        className="login-session"
      >
        <p className="login-session__identity">
          {t("signedInAs", { email: session.user.email })}
        </p>
        {authError ? (
          <p className="login-error" role="alert">
            {authError}
          </p>
        ) : null}
        <button
          className="login-submit"
          disabled={isSigningOut}
          onClick={() => void signOut()}
          type="button"
        >
          {isSigningOut ? t("signingOut") : t("signOut")}
        </button>
      </section>
    );
  }

  return (
    <>
      {sessionPending ? (
        <p aria-live="polite" className="login-session-status" role="status">
          {t("sessionLoading")}
        </p>
      ) : null}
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
          <input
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
            <input
              aria-describedby={passwordError ? "password-error" : undefined}
              aria-invalid={passwordError !== undefined}
              autoComplete="current-password"
              className="login-input"
              id="password"
              placeholder={t("passwordPlaceholder")}
              type={showPassword ? "text" : "password"}
              {...register("password")}
            />
            <button
              aria-label={t(showPassword ? "hidePassword" : "showPassword")}
              className="login-password__toggle"
              onClick={() => setShowPassword(!showPassword)}
              type="button"
            >
              <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
                <path
                  d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.7"
                />
                <circle
                  cx="12"
                  cy="12"
                  r="2.6"
                  stroke="currentColor"
                  strokeWidth="1.7"
                />
              </svg>
            </button>
          </div>
          {passwordError ? (
            <p className="login-field__error" id="password-error" role="alert">
              {passwordError}
            </p>
          ) : null}
        </div>
        <button className="login-submit" disabled={isSubmitting} type="submit">
          {isSubmitting ? t("submitting") : t("submit")}
        </button>
      </form>
    </>
  );
}
