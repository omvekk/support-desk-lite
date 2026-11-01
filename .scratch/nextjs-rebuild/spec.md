## Problem Statement

The starter needs an independently deployed Next.js frontend, a typed Hono API, and consistent internal package names while preserving its existing HTTP contract.

## Solution

Rebuild the web application with the Next.js App Router, preserve the independent Hono API and shared contracts, and rename internal packages to the @repo namespace.

## User Stories

1. As a developer, I want a server-rendered home page so that I can understand the starter.
2. As a developer, I want navigation to an interactive example so that I can explore browser behavior.
3. As a developer, I want a server component to call the real API so that I can verify server-side integration.
4. As a developer, I want a client component to call the real API so that I can verify browser integration.
5. As a user, I want a pending state during a request so that I know it is in progress.
6. As a user, I want successful health data displayed so that I can see the API response.
7. As a developer, I want to trigger an invalid query so that I can inspect actual validation failures.
8. As a developer, I want to see HTTP status, error code, field details and request ID so that failures remain diagnosable.
9. As a developer, I want network and malformed response failures distinguished from API errors so that I can troubleshoot them.
10. As a developer, I want the API route type to define RPC calls so that request and response changes are type checked.
11. As a developer, I want shared schemas to validate response envelopes so that runtime responses obey the contract.
12. As a developer, I want a type-only API import so that API runtime and database code do not enter browser bundles.
13. As a developer, I want to retain local form validation and client state examples so that I can explore interaction patterns.
14. As a user, I want loading, error and not-found states so that navigation failures are understandable.
15. As an operator, I want independent API health probes so that I can monitor service availability.
16. As an API consumer, I want HTTP status semantics and the existing success and error envelope so that integrations remain compatible.
17. As an API consumer, I want invalid JSON and schema errors to keep their error codes so that I can handle each failure.
18. As an operator, I want server-generated request IDs and structured error logs so that I can trace failures.
19. As a browser client, I want CORS headers on success and error responses so that configured origins can read responses and request IDs.
20. As a deployer, I want a private server-side API address so that Next.js can reach the API on an internal network.
21. As a deployer, I want a separate public browser API address so that browsers can reach the API without exposing internal addresses.
22. As a deployer, I want API origin configuration so that cross-origin requests work in each environment.
23. As a security-conscious operator, I want secrets confined to server environments so that they are not included in browser bundles.
24. As a developer, I want consistent workspace package names so that dependencies resolve predictably.
25. As a developer, I want existing package exports and responsibilities preserved so that clients remain compatible.
26. As a developer, I want a reproducible lockfile and workspace install so that setup works consistently.
27. As a maintainer, I want type checking, lint, tests and builds so that changes can be verified.
28. As a maintainer, I want existing API and contract tests retained so that HTTP behavior is protected.
29. As a deployer, I want independent application images and Compose configuration so that I can run the complete stack.
30. As a developer, I want accurate setup, RPC, environment and deployment documentation so that I can extend the starter.

## Implementation Decisions

- Use Next.js App Router with server and client components, loading, error and not-found states. Keep the API independent and import its route type only.
- Preserve the health endpoints, schemas, response envelope, validation, request ID, CORS and error semantics described in the existing ADR.
- Use the existing RPC route type and shared response schemas, with separate public browser and internal server URLs.
- Rename only internal package names and references to @repo, preserving export paths and responsibilities.
- Update deployment and documentation to match actual behavior; do not introduce a backend proxy.

## Testing Decisions

Test externally observable API contracts and error behavior at HTTP boundaries, retain existing contract and API tests, check RPC types with TypeScript, and verify real server and browser integration where available. Run workspace lint, typecheck, test and build, and validate affected container builds where possible.

## Out of Scope

Product features, authentication, database schema changes, unrelated dependency upgrades and additional backend services.

## Further Notes

Treat this workspace as independent; do not rely on external repository history.
