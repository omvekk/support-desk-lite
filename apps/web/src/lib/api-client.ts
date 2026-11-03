import type { ApiApp } from "@repo/api/rpc";
import {
  type ApiErrorCode,
  type ApiSuccessResponse,
  type ApiValidationIssue,
  apiErrorResponseSchema,
  apiHealthSuccessResponseSchema,
  type CreateInternalNoteRequest,
  type CreateTicketRequest,
  type CreateTicketStatusChangeRequest,
  currentUserSuccessResponseSchema,
  type PublicReplyOperationRequest,
  type SupportOverview,
  supportOverviewSuccessResponseSchema,
  type TicketAnalysisSubmission,
  type TicketAssignableAgents,
  type TicketAssigneeUpdate,
  type TicketAssigneeUpdateRequest,
  type TicketCreated,
  type TicketDetail,
  type TicketFieldsUpdate,
  type TicketFieldsUpdateRequest,
  type TicketInternalNote,
  type TicketList,
  type TicketListQueryInput,
  type TicketMessages,
  type TicketMessagesQueryInput,
  type TicketPublicReply,
  type TicketStateChange,
  ticketAnalysisSubmissionSuccessResponseSchema,
  ticketAssignableAgentsSuccessResponseSchema,
  ticketAssigneeUpdateSuccessResponseSchema,
  ticketCreateSuccessResponseSchema,
  ticketDetailSuccessResponseSchema,
  ticketFieldsUpdateSuccessResponseSchema,
  ticketInternalNoteSuccessResponseSchema,
  ticketListSuccessResponseSchema,
  ticketMessagesSuccessResponseSchema,
  ticketPublicReplySuccessResponseSchema,
  ticketStateChangeSuccessResponseSchema,
} from "@repo/contracts";
import { hc } from "hono/client";
import type { z } from "zod";

export class ApiHttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: ApiErrorCode,
    message: string,
    readonly issues: ApiValidationIssue[] | undefined,
    readonly requestId: string,
  ) {
    super(message);
    this.name = "ApiHttpError";
  }
}

export class ApiNetworkError extends Error {
  constructor(cause: unknown) {
    super("Could not reach the API", { cause });
    this.name = "ApiNetworkError";
  }
}

export class ApiResponseError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly requestId: string | null,
    cause?: unknown,
  ) {
    super(message, { cause });
    this.name = "ApiResponseError";
  }
}

export async function decodeApiResponse<T>(
  response: Response,
  successSchema: z.ZodType<ApiSuccessResponse<T>>,
): Promise<T> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch (cause) {
    throw new ApiResponseError(
      response.status,
      "API returned invalid JSON",
      response.headers.get("X-Request-Id"),
      cause,
    );
  }

  if (response.ok) {
    const result = successSchema.safeParse(payload);
    if (!result.success) {
      throw new ApiResponseError(
        response.status,
        "API returned an invalid success response",
        response.headers.get("X-Request-Id"),
        result.error,
      );
    }

    return result.data.data;
  }

  const result = apiErrorResponseSchema.safeParse(payload);
  if (!result.success) {
    throw new ApiResponseError(
      response.status,
      "API returned an invalid error response",
      response.headers.get("X-Request-Id"),
      result.error,
    );
  }

  throw new ApiHttpError(
    response.status,
    result.data.error.code,
    result.data.error.message,
    result.data.error.issues,
    result.data.meta.requestId,
  );
}

export async function requestApi<T>(
  request: () => Promise<Response>,
  successSchema: z.ZodType<ApiSuccessResponse<T>>,
): Promise<T> {
  let response: Response;
  try {
    response = await request();
  } catch (cause) {
    if (
      cause instanceof ApiHttpError ||
      cause instanceof ApiNetworkError ||
      cause instanceof ApiResponseError
    ) {
      throw cause;
    }
    throw new ApiNetworkError(cause);
  }

  return decodeApiResponse(response, successSchema);
}

type ApiRpcClient = ReturnType<typeof hc<ApiApp>>;

export function requestWithApiClient<T>(
  baseUrl: string,
  request: (client: ApiRpcClient) => Promise<Response>,
  successSchema: z.ZodType<ApiSuccessResponse<T>>,
): Promise<T> {
  const client = hc<ApiApp>(baseUrl);
  return requestApi(() => request(client), successSchema);
}

export function fetchApiHealth(baseUrl: string) {
  return requestWithApiClient(
    baseUrl,
    (client) =>
      client.api.v1.health.$get({ query: {} }, { init: { cache: "no-store" } }),
    apiHealthSuccessResponseSchema,
  );
}

export function fetchCurrentUser(baseUrl: string, signal?: AbortSignal) {
  return requestWithApiClient(
    baseUrl,
    (client) =>
      client.api.v1.me.$get(
        {},
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    currentUserSuccessResponseSchema,
  );
}

export function createTicket(baseUrl: string, input: CreateTicketRequest) {
  return requestWithApiClient<TicketCreated>(
    baseUrl,
    (client) =>
      client.api.v1.tickets.$post(
        { json: input },
        { init: { credentials: "include" } },
      ),
    ticketCreateSuccessResponseSchema,
  );
}

export function fetchTicketDetail(
  baseUrl: string,
  ticketId: string,
  signal?: AbortSignal,
) {
  return requestWithApiClient<TicketDetail>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"].$get(
        { param: { ticketId } },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    ticketDetailSuccessResponseSchema,
  );
}

export function fetchTicketAssignableAgents(
  baseUrl: string,
  ticketId: string,
  signal?: AbortSignal,
) {
  return requestWithApiClient<TicketAssignableAgents>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"].assignees.$get(
        { param: { ticketId } },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    ticketAssignableAgentsSuccessResponseSchema,
  );
}

export function updateTicketAssignee(
  baseUrl: string,
  ticketId: string,
  input: TicketAssigneeUpdateRequest,
) {
  return requestWithApiClient<TicketAssigneeUpdate>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"].assignee.$patch(
        { param: { ticketId }, json: input },
        { init: { credentials: "include" } },
      ),
    ticketAssigneeUpdateSuccessResponseSchema,
  );
}

export function updateTicketFields(
  baseUrl: string,
  ticketId: string,
  input: TicketFieldsUpdateRequest,
) {
  return requestWithApiClient<TicketFieldsUpdate>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"].fields.$patch(
        { param: { ticketId }, json: input },
        { init: { credentials: "include" } },
      ),
    ticketFieldsUpdateSuccessResponseSchema,
  );
}

export function resubmitTicketAnalysis(baseUrl: string, ticketId: string) {
  return requestWithApiClient<TicketAnalysisSubmission>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"]["analysis-submissions"].$post(
        { param: { ticketId } },
        { init: { credentials: "include" } },
      ),
    ticketAnalysisSubmissionSuccessResponseSchema,
  );
}

export function fetchTicketMessages(
  baseUrl: string,
  ticketId: string,
  input: TicketMessagesQueryInput,
  signal?: AbortSignal,
) {
  return requestWithApiClient<TicketMessages>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"].messages.$get(
        {
          param: { ticketId },
          query: {
            limit: String(input.limit ?? 50),
            ...(input.beforeCreatedAt
              ? { beforeCreatedAt: input.beforeCreatedAt }
              : {}),
            ...(input.beforeId ? { beforeId: input.beforeId } : {}),
          },
        },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    ticketMessagesSuccessResponseSchema,
  );
}

export function sendPublicReply(
  baseUrl: string,
  ticketId: string,
  input: PublicReplyOperationRequest,
) {
  return requestWithApiClient<TicketPublicReply>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"].messages.$post(
        { param: { ticketId }, json: input },
        { init: { credentials: "include" } },
      ),
    ticketPublicReplySuccessResponseSchema,
  );
}

export function startOrReopenTicket(
  baseUrl: string,
  ticketId: string,
  input: CreateTicketStatusChangeRequest,
) {
  return requestWithApiClient<TicketStateChange>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"].status.$patch(
        { param: { ticketId }, json: input },
        { init: { credentials: "include" } },
      ),
    ticketStateChangeSuccessResponseSchema,
  );
}

export function closeResolvedTicket(baseUrl: string, ticketId: string) {
  return requestWithApiClient<TicketStateChange>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"].close.$post(
        { param: { ticketId } },
        { init: { credentials: "include" } },
      ),
    ticketStateChangeSuccessResponseSchema,
  );
}

export function sendInternalNote(
  baseUrl: string,
  ticketId: string,
  input: CreateInternalNoteRequest,
) {
  return requestWithApiClient<TicketInternalNote>(
    baseUrl,
    (client) =>
      client.api.v1.tickets[":ticketId"]["internal-notes"].$post(
        { param: { ticketId }, json: input },
        { init: { credentials: "include" } },
      ),
    ticketInternalNoteSuccessResponseSchema,
  );
}

export function fetchTicketList(
  baseUrl: string,
  input: TicketListQueryInput,
  signal?: AbortSignal,
) {
  return requestWithApiClient<TicketList>(
    baseUrl,
    (client) =>
      client.api.v1.tickets.$get(
        {
          query: {
            page: String(input.page ?? 1),
            pageSize: String(input.pageSize ?? 10),
            ...(input.status ? { status: input.status } : {}),
            ...(input.category ? { category: input.category } : {}),
            ...(input.priority ? { priority: input.priority } : {}),
            ...(input.assigneeId ? { assigneeId: input.assigneeId } : {}),
            ...(input.search?.trim() ? { search: input.search.trim() } : {}),
          },
        },
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    ticketListSuccessResponseSchema,
  );
}

export function fetchSupportOverview(baseUrl: string, signal?: AbortSignal) {
  return requestWithApiClient<SupportOverview>(
    baseUrl,
    (client) =>
      client.api.v1.overview.$get(
        {},
        {
          init: {
            cache: "no-store",
            credentials: "include",
            ...(signal ? { signal } : {}),
          },
        },
      ),
    supportOverviewSuccessResponseSchema,
  );
}

// Deliberately invalid input demonstrates the API's runtime validation boundary.
export function fetchInvalidApiHealth(baseUrl: string) {
  const client = hc<ApiApp>(baseUrl);
  const url = client.api.v1.health.$url({ query: {} });
  url.searchParams.set("verbose", "invalid");
  return requestApi(() => fetch(url), apiHealthSuccessResponseSchema);
}
