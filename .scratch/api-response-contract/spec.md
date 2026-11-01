# Unified API Responses and Error Handling

Status: Complete

## Confirmed Decisions

- Apply the shared response envelope to business API JSON responses. Downloads, SSE, redirects, and bodyless responses follow their respective protocols. Keep `/health` as a simple probe and wrap `/api/v1/health` as the client-facing example.
- Preserve HTTP status semantics. Error responses also carry a stable application error code and a message.
- Design for first-party clients, including Web and future clients. Update the current Web consumer together with the API; no released-client compatibility requirement has been identified.
- Success responses contain `{ success: true, data }`; failures contain `{ success: false, error: { code, message } }`. Success and error payloads are mutually exclusive.
- Keep `GET /health` as the existing simple infrastructure probe. Wrap `GET /api/v1/health` as the client integration example. Unmatched `/api/*` routes return the shared JSON error envelope.
- Use stable, descriptive string error codes. Introduce common codes needed by current behavior, and add business-specific codes only when required.
- Public messages are short English fallback explanations. Clients branch on codes and can localize messages. Expected errors expose explicitly selected public explanations; unexpected failures expose a fixed generic message and keep internal details server-side.
- Request validation failures include an `error.issues` array with `source`, a field/index `path`, a contract-owned `code`, and a safe `message`. Do not expose raw submitted values or complete Zod error objects.
- Generate a server-owned request ID for each request. Shared JSON responses include `meta.requestId`; responses also expose `X-Request-Id`, with browser access allowed through CORS.
- Distinguish malformed JSON (`400 / INVALID_JSON`) from invalid request fields (`400 / VALIDATION_ERROR`). Invalid server response data is an internal failure (`500 / INTERNAL_SERVER_ERROR`).
- The Web client centrally decodes API errors into a client error carrying HTTP status, code, and available details, and unwraps successful `data`. Distinguish network failures and malformed/non-contract responses. Integrate the health query without adding global notifications or a new automatic retry policy.
- Unmatched paths throughout the API service return the shared `404 / NOT_FOUND` response.
- Represent expected failures with a lightweight API-local error type carrying status, stable code, and explicitly safe public information. Keep server error classes and formatting logic out of `packages/contracts`.
- Map Hono `HTTPException` statuses to safe default error codes/messages instead of exposing arbitrary exception messages. Preserve required protocol headers such as `WWW-Authenticate` and `Retry-After` without reusing an incompatible original response body.
- Log all `5xx` failures as structured records to standard output/error, with request ID, method, path, status, and redacted exception diagnostics. Do not routinely log expected `4xx` failures, request bodies, authentication headers, or full query strings. Add no logging dependency or external logging service.
- Validate API output and client success/error input with shared runtime schemas. Preserve Hono RPC success inference; parse global errors using the shared error schema because global Hono handlers do not automatically extend every route's RPC output type. Treat inconsistent HTTP status and envelope discriminators as malformed responses.
- Limit implementation to shared contracts, API response/error handling, request correlation, and the current Web health integration. Add no production debug routes, authentication, pagination, speculative business codes, or new download/streaming endpoints.

## Current State

- The production API exposes two health endpoints and no product business endpoints. Tests add temporary routes to exercise error and validator behavior without publishing those routes.
- Versioned API errors, unmatched routes, and invalid server output use the shared JSON error envelope. The infrastructure probe keeps its simple response body.
- The Web consumer validates success and error envelopes, unwraps success data, and distinguishes API, network, and response-format errors.

## Template Readiness Gate

All five checks below are required before adopting this implementation as the project template. Complete P1 before P2; P2 remains a release gate even though its priority is lower.

- **P1 — Stable JSON parse classification:** `apiValidator('json')` handles failures from the JSON parse stage as `INVALID_JSON`, then delegates valid JSON to `zValidator` for Schema validation. The classification does not inspect Hono exception messages and does not change unrelated `HTTPException` errors.
- **P1 — Request ID and CORS matrix:** normal API responses, query and body validation failures, malformed JSON, unknown API routes, and 500 responses carry `X-Request-Id` matching `meta.requestId`. Requests from the configured browser origin can read the ID. The client cannot override the server-generated value.
- **P2 — Web response format negatives:** tests reject status/envelope contradictions, malformed JSON, missing request IDs, and invalid error fields as response-format errors; network failures remain network errors, and existing typed API errors are not wrapped again.
- **P2 — Validator type inference:** compile-checked routes consume `context.req.valid(...)` for query, param, header, and JSON targets.
- **P2 — Diagnostic and protocol-header boundaries:** tests prove sensitive exception data is redacted from server logs and responses, and only the allowlisted `Allow`, `Retry-After`, and `WWW-Authenticate` headers survive `HTTPException` mapping.

## Response Examples

Successful versioned health response:

```json
{
  "success": true,
  "data": { "status": "ok", "apiVersion": "v1" },
  "meta": { "requestId": "<server-generated-id>" }
}
```

Request validation failure with HTTP status 400:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request parameters",
    "issues": [
      {
        "source": "query",
        "path": ["verbose"],
        "code": "invalid_value",
        "message": "Invalid value"
      }
    ]
  },
  "meta": { "requestId": "<server-generated-id>" }
}
```

`issues` is present for request validation errors. Validation issue codes are owned by the shared contract rather than inferred from Zod internals; paths support strings and numeric array indexes. Public validation messages must not echo submitted secrets.

## Module Responsibilities

- `packages/contracts`: success/error/meta schemas, validation issue schemas, endpoint response schemas, and types inferred with `z.infer`.
- `apps/api`: route declarations in `src/app.ts`; request validation through the `apiValidator` wrapper around `@hono/zod-validator` for query, path, header, and JSON inputs. The wrapper identifies JSON parse failures before handing valid JSON to `zValidator`; schema failures remain `VALIDATION_ERROR`. API-local code handles request IDs, response construction, error mapping, CORS-safe error boundaries, and redacted diagnostics.
- `apps/web`: Hono RPC calls using the existing type-only API import, shared-schema decoding, typed client errors, and successful data unwrapping for the health query.

Maintain the existing database and secret boundaries. Do not add a repository, service, DI system, shared SDK package, or general infrastructure abstraction.

## Acceptance Criteria

- The infrastructure health endpoint retains its current simple body; versioned health uses the success envelope.
- API success and error responses carry a server-generated request ID matching `X-Request-Id`. The header is exposed to the configured browser origin.
- Invalid query input returns safe structured validation issues. Malformed JSON returns `INVALID_JSON`; valid JSON with invalid fields returns `VALIDATION_ERROR`. Exercise JSON cases through test-only routes when needed rather than adding a production endpoint.
- Unknown paths return the shared `404 / NOT_FOUND` body.
- Expected errors retain their chosen status/code/public message; framework exceptions use safe default mappings and preserve necessary protocol headers.
- Unexpected exceptions and invalid server output return a generic `500 / INTERNAL_SERVER_ERROR`, with request-correlated server diagnostics and no leaked internal details.
- The Web consumer unwraps valid success data, exposes structured API errors, and distinguishes network failures from invalid responses, including HTTP/envelope contradictions.
- Tests cover these observable behaviors, including request ID consistency, protected information, and required error headers. Do not add global notifications or alter the existing retry policy.
- All five checks in the Template Readiness Gate pass before template adoption; P1 checks are completed before P2 checks.
- Run `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build`; resolve issues introduced by implementation. If workspace dependencies change, build affected Docker images and verify startup entrypoints as required by repository instructions.

## Completion Notes

- Added shared success, error, metadata, and normalized validation issue schemas with inferred types.
- Added API request IDs, JSON response construction, request/body validation formatting, expected and framework error mapping, unknown-route handling, and redacted `5xx` diagnostics.
- Added Web response decoding, typed API/network/format errors, and runtime validation for the versioned health query.
- Removed framework-message matching from `INVALID_JSON` classification, added an API error boundary inside CORS middleware, and verified request-ID/CORS consistency across success, validation, malformed JSON, not-found, and 500 responses.
- Added client contract-negative tests, compile-checked validator examples for all four input targets, and tests for log redaction, client request-ID rejection, and protocol-header allowlisting. These are all required template readiness checks.
- Verified `corepack pnpm lint`, `corepack pnpm typecheck`, `corepack pnpm test`, and `corepack pnpm build`.
- Built both affected Docker images. The Web container returned `200 text/html` for `/`; the API container returned `200` for both health endpoints, with a matching body/header request ID on the versioned response.
