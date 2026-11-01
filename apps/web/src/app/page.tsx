import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getServerEnv } from "@/config/env.server";
import { fetchApiHealth } from "@/lib/api-client";

async function ApiHealth() {
  await connection();
  const { API_INTERNAL_URL } = getServerEnv();
  let result: string;
  try {
    const health = await fetchApiHealth(API_INTERNAL_URL);
    result = `${health.status} (${health.apiVersion})`;
  } catch (error) {
    result = error instanceof Error ? error.message : "API request failed";
  }
  return <p>Live API health: {result}</p>;
}

export default function Home() {
  return (
    <main>
      <p className="eyebrow">TypeScript fullstack starter</p>
      <h1>A clear foundation for your next application.</h1>
      <p>
        Next.js App Router, an independent Hono API, shared Zod contracts, and
        typed Hono RPC.
      </p>
      <section>
        <h2>Server Component → Hono RPC</h2>
        <Suspense fallback={<p>Loading API health…</p>}>
          <ApiHealth />
        </Suspense>
      </section>
      <Link className="button" href="/app">
        Open interactive demo
      </Link>
    </main>
  );
}
