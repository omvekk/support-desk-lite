"use client";

import { type FormEvent, useState } from "react";
import { authClient } from "@/lib/auth-client";

export function AuthDemo() {
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const result =
        mode === "sign-in"
          ? await authClient.signIn.email({ email, password })
          : await authClient.signUp.email({ name, email, password });
      setMessage(
        result.error?.message ??
          (mode === "sign-in" ? "Signed in." : "Account created."),
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Authentication failed.",
      );
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setPending(true);
    setMessage("");
    try {
      const result = await authClient.signOut();
      setMessage(result.error?.message ?? "Signed out.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Sign out failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section>
      <h2>Better Auth</h2>
      {sessionPending ? (
        <p>Loading session…</p>
      ) : session ? (
        <>
          <p>Signed in as {session.user.email}</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          <p>Use email and password to create an account or sign in.</p>
          <form onSubmit={(event) => void submit(event)}>
            {mode === "sign-up" && (
              <label>
                Name{" "}
                <input
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
            )}
            <label>
              Email{" "}
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label>
              Password{" "}
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <button type="submit" disabled={pending}>
              {pending
                ? "Working…"
                : mode === "sign-in"
                  ? "Sign in"
                  : "Create account"}
            </button>
          </form>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              setMode(mode === "sign-in" ? "sign-up" : "sign-in");
              setMessage("");
            }}
          >
            {mode === "sign-in"
              ? "Create an account"
              : "I already have an account"}
          </button>
        </>
      )}
      <p aria-live="polite">{message}</p>
    </section>
  );
}
