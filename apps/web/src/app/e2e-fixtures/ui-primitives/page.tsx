import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { UiPrimitivesFixture } from "./ui-primitives-fixture";

/**
 * E2E-only fixture for the shared Dialog and Tabs primitives (Ticket 02).
 * It is never reachable in production: without `E2E_ENABLE_FIXTURES=true` the
 * route 404s. `cookies()` keeps the page request-time so the env gate is
 * evaluated at runtime instead of being baked in by the production build.
 */
export default async function UiPrimitivesFixturePage() {
  await cookies();
  if (process.env.E2E_ENABLE_FIXTURES !== "true") notFound();

  return (
    <main className="grid max-w-3xl gap-6 p-8">
      <h1 className="text-[22px] font-semibold text-foreground">
        UI primitives fixture
      </h1>
      <UiPrimitivesFixture />
    </main>
  );
}
