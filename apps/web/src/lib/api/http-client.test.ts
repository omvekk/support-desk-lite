import {
  apiErrorResponseSchema,
  apiHealthSuccessResponseSchema,
} from "@repo/contracts";
import { describe, expect, it, vi } from "vitest";
import {
  ApiHttpError,
  ApiNetworkError,
  ApiResponseError,
  decodeApiResponse,
  requestApi,
  requestWithApiClient,
} from "./http-client.js";

describe("API client response decoding", () => {
  it("runs typed RPC requests through the shared response entry", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        success: true,
        data: { status: "ok", apiVersion: "v1" },
        meta: { requestId: "request-123" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    try {
      await expect(
        requestWithApiClient(
          "http://api.test",
          (client) => client.api.v1.health.$get({ query: {} }),
          apiHealthSuccessResponseSchema,
        ),
      ).resolves.toEqual({ status: "ok", apiVersion: "v1" });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("unwraps and validates successful data", async () => {
    const response = Response.json({
      success: true,
      data: { status: "ok", apiVersion: "v1" },
      meta: { requestId: "request-123" },
    });

    await expect(
      decodeApiResponse(response, apiHealthSuccessResponseSchema),
    ).resolves.toEqual({
      status: "ok",
      apiVersion: "v1",
    });
  });

  it("exposes structured API errors including validation details", async () => {
    const body = apiErrorResponseSchema.parse({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request parameters",
        issues: [
          {
            source: "query",
            path: ["verbose"],
            code: "invalid_value",
            message: "Invalid value",
          },
        ],
      },
      meta: { requestId: "request-123" },
    });
    const response = Response.json(body, { status: 400 });

    await expect(
      decodeApiResponse(response, apiHealthSuccessResponseSchema),
    ).rejects.toMatchObject({
      name: "ApiHttpError",
      status: 400,
      code: "VALIDATION_ERROR",
      issues: body.error.issues,
      requestId: "request-123",
    } satisfies Partial<ApiHttpError>);
  });

  it("distinguishes network errors from malformed and contradictory responses", async () => {
    await expect(
      requestApi(
        () => Promise.reject(new TypeError("offline")),
        apiHealthSuccessResponseSchema,
      ),
    ).rejects.toBeInstanceOf(ApiNetworkError);

    const malformed = new Response("not json", { status: 200 });
    await expect(
      decodeApiResponse(malformed, apiHealthSuccessResponseSchema),
    ).rejects.toBeInstanceOf(ApiResponseError);
    const malformedErrorResponse = new Response("not json", { status: 400 });
    await expect(
      decodeApiResponse(malformedErrorResponse, apiHealthSuccessResponseSchema),
    ).rejects.toBeInstanceOf(ApiResponseError);

    const successEnvelopeOnErrorStatus = Response.json(
      {
        success: true,
        data: { status: "ok", apiVersion: "v1" },
        meta: { requestId: "request-123" },
      },
      { status: 400 },
    );
    await expect(
      decodeApiResponse(
        successEnvelopeOnErrorStatus,
        apiHealthSuccessResponseSchema,
      ),
    ).rejects.toBeInstanceOf(ApiResponseError);

    const failureEnvelopeOnSuccessStatus = Response.json(
      apiErrorResponseSchema.parse({
        success: false,
        error: { code: "NOT_FOUND", message: "Resource not found" },
        meta: { requestId: "request-123" },
      }),
    );
    await expect(
      decodeApiResponse(
        failureEnvelopeOnSuccessStatus,
        apiHealthSuccessResponseSchema,
      ),
    ).rejects.toBeInstanceOf(ApiResponseError);
  });

  it("rejects invalid success and error envelope shapes", async () => {
    const missingSuccessRequestId = Response.json({
      success: true,
      data: { status: "ok", apiVersion: "v1" },
      meta: {},
    });
    const missingErrorRequestId = Response.json(
      {
        success: false,
        error: { code: "NOT_FOUND", message: "Resource not found" },
        meta: {},
      },
      { status: 404 },
    );
    const invalidErrorFields = Response.json(
      {
        success: false,
        error: { code: "PRIVATE_CODE", message: 42 },
        meta: { requestId: "request-123" },
      },
      { status: 400 },
    );

    await expect(
      decodeApiResponse(
        missingSuccessRequestId,
        apiHealthSuccessResponseSchema,
      ),
    ).rejects.toBeInstanceOf(ApiResponseError);
    await expect(
      decodeApiResponse(missingErrorRequestId, apiHealthSuccessResponseSchema),
    ).rejects.toBeInstanceOf(ApiResponseError);
    await expect(
      decodeApiResponse(invalidErrorFields, apiHealthSuccessResponseSchema),
    ).rejects.toBeInstanceOf(ApiResponseError);
  });

  it("does not rewrap API errors thrown by the request callback", async () => {
    const httpError = new ApiHttpError(
      409,
      "CONFLICT",
      "The resource is already active",
      undefined,
      "request-123",
    );
    const responseError = new ApiResponseError(
      200,
      "Invalid API response",
      null,
    );
    const networkError = new ApiNetworkError(new TypeError("offline"));

    await expect(
      requestApi(
        () => Promise.reject(httpError),
        apiHealthSuccessResponseSchema,
      ),
    ).rejects.toBe(httpError);
    await expect(
      requestApi(
        () => Promise.reject(responseError),
        apiHealthSuccessResponseSchema,
      ),
    ).rejects.toBe(responseError);
    await expect(
      requestApi(
        () => Promise.reject(networkError),
        apiHealthSuccessResponseSchema,
      ),
    ).rejects.toBe(networkError);
  });
});
