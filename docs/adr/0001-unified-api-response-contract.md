# Use a discriminated JSON envelope with HTTP status semantics

First-party clients share business API JSON responses shaped as `{ success: true, data }` or `{ success: false, error: { code, message } }`, while HTTP status codes retain their normal semantics. The explicit discriminator supports predictable client branching and TypeScript narrowing; stable string error codes support application behavior and localization independently of English fallback messages.

This chooses an explicit success discriminator over inferring the payload shape solely from HTTP status or field presence. Infrastructure probes and non-JSON protocols retain their own response formats; versioned health responses exercise the shared client contract.

Both envelope variants carry `meta.requestId`, matching the server-generated `X-Request-Id` response header. Request validation errors expose normalized field issues whose codes belong to the shared contract, keeping consumers independent of Zod's internal error representation.

Shared schemas validate runtime responses on both sides of the HTTP boundary. Hono RPC continues to infer route success types, while clients parse globally handled errors using the shared error schema because global exception handlers do not automatically become part of each route's inferred response union.
