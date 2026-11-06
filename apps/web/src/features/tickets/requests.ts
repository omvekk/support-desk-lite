import {
  type CreateInternalNoteRequest,
  type CreateTicketRequest,
  type CreateTicketStatusChangeRequest,
  type PublicReplyOperationRequest,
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
import { requestWithApiClient } from "@/lib/api/http-client";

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
