"use client";

import { useState } from "react";
import { clientEnv } from "@/config/env.client";
import {
  ApiHttpError,
  fetchApiHealth,
  fetchInvalidApiHealth,
} from "@/lib/api-client";
import { starterFormSchema } from "@/lib/schemas";
import { AuthDemo } from "./auth-demo";

export function Workspace() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState("Choose “Check API” to make a request.");
  const [clicks, setClicks] = useState(0);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  async function check(invalid = false) {
    setPending(true);
    try {
      const baseUrl = clientEnv.NEXT_PUBLIC_API_URL;
      const health = await (invalid
        ? fetchInvalidApiHealth(baseUrl)
        : fetchApiHealth(baseUrl));
      setResult(`API status: ${health.status} (${health.apiVersion})`);
    } catch (error) {
      setResult(
        error instanceof ApiHttpError
          ? `${error.status} ${error.code}: ${error.message} ${error.issues?.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join(", ") ?? ""} (requestId: ${error.requestId})`
          : error instanceof Error
            ? error.message
            : "API request failed",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <main>
      <p className="eyebrow">Client Component</p>
      <h1>Interactive workspace</h1>
      <section>
        <h2>Hono RPC</h2>
        <p aria-live="polite">{pending ? "Checking API…" : result}</p>
        <button type="button" disabled={pending} onClick={() => void check()}>
          Check API
        </button>{" "}
        <button
          type="button"
          disabled={pending}
          onClick={() => void check(true)}
        >
          Send invalid query
        </button>
      </section>
      <AuthDemo />
      <section>
        <h2>Client state</h2>
        <button type="button" onClick={() => setClicks(clicks + 1)}>
          Clicks: {clicks}
        </button>
      </section>
      <section>
        <h2>Web-local validation</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const parsed = starterFormSchema.safeParse({ displayName: name });
            setMessage(
              parsed.success
                ? `Saved: ${parsed.data.displayName}`
                : "Enter a display name (up to 80 characters).",
            );
          }}
        >
          <label>
            Display name{" "}
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <button type="submit">Submit</button>
        </form>
        <p aria-live="polite">{message}</p>
      </section>
      <section>
        <h2>API contracts and errors</h2>
        <p>
          The API validates input and returns a success or error envelope with a
          request ID. Errors include an HTTP status and a stable code; invalid
          input can include validation details.
        </p>
      </section>
    </main>
  );
}
