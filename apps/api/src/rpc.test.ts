import type {
  CreateTicketRequest,
  CurrentUserSuccessResponse,
  SupportOverviewSuccessResponse,
  TicketAnalysisSubmissionSuccessResponse,
  TicketCreateSuccessResponse,
  TicketDetailSuccessResponse,
  TicketListSuccessResponse,
  TicketMessagesSuccessResponse,
  TicketStateChangeSuccessResponse,
} from '@repo/contracts';
import type { hc, InferRequestType, InferResponseType } from 'hono/client';
import { describe, expectTypeOf, it } from 'vitest';
import type { ApiApp } from './rpc.js';

type ApiClient = ReturnType<typeof hc<ApiApp>>;

type TicketDetailResponse = InferResponseType<
  ApiClient['api']['v1']['tickets'][':ticketId']['$get'],
  200
>;
type TicketListResponse = InferResponseType<ApiClient['api']['v1']['tickets']['$get'], 200>;
type TicketCreateResponse = InferResponseType<ApiClient['api']['v1']['tickets']['$post'], 201>;
type TicketMessagesResponse = InferResponseType<
  ApiClient['api']['v1']['tickets'][':ticketId']['messages']['$get'],
  200
>;
type TicketStatusResponse = InferResponseType<
  ApiClient['api']['v1']['tickets'][':ticketId']['status']['$patch'],
  200
>;
type AnalysisResponse = InferResponseType<
  ApiClient['api']['v1']['tickets'][':ticketId']['analysis-submissions']['$post'],
  201
>;
type OverviewResponse = InferResponseType<ApiClient['api']['v1']['overview']['$get'], 200>;
type IdentityResponse = InferResponseType<ApiClient['api']['v1']['me']['$get'], 200>;

type TicketDetailRequest = InferRequestType<ApiClient['api']['v1']['tickets'][':ticketId']['$get']>;
type TicketCreateRequest = InferRequestType<ApiClient['api']['v1']['tickets']['$post']>;
type TicketListRequest = InferRequestType<ApiClient['api']['v1']['tickets']['$get']>;
type TicketMessagesRequest = InferRequestType<
  ApiClient['api']['v1']['tickets'][':ticketId']['messages']['$get']
>;
type AnalysisRequest = InferRequestType<
  ApiClient['api']['v1']['tickets'][':ticketId']['analysis-submissions']['$post']
>;
type OverviewRequest = InferRequestType<ApiClient['api']['v1']['overview']['$get']>;
type IdentityRequest = InferRequestType<ApiClient['api']['v1']['me']['$get']>;

// These assignments fail compilation if composition erases routes, parameters,
// request bodies, or declared success responses anywhere in the typed chain.
const ticketDetailRequest: TicketDetailRequest = {
  param: { ticketId: '11111111-1111-4111-8111-111111111111' },
};
const ticketCreateRequestValue: CreateTicketRequest = { subject: 'Subject', description: 'Body' };
const ticketCreateRequest: TicketCreateRequest = { json: ticketCreateRequestValue };
const ticketListRequest: TicketListRequest = { query: { page: '1', pageSize: '10' } };
const ticketMessagesRequest: TicketMessagesRequest = {
  param: { ticketId: '11111111-1111-4111-8111-111111111111' },
  query: { limit: '50' },
};
const analysisRequest: AnalysisRequest = {
  param: { ticketId: '11111111-1111-4111-8111-111111111111' },
};
const overviewRequest: OverviewRequest = {};
const identityRequest: IdentityRequest = {};

// These calls exercise the client entrypoints so inference is checked at the
// same seam the Web application consumes. The function is never executed.
function checkClientInference(client: ApiClient) {
  void client.api.v1.tickets.$get(ticketListRequest);
  void client.api.v1.tickets.$post(ticketCreateRequest);
  void client.api.v1.tickets[':ticketId'].$get(ticketDetailRequest);
  void client.api.v1.tickets[':ticketId'].messages.$get(ticketMessagesRequest);
  void client.api.v1.tickets[':ticketId']['analysis-submissions'].$post(analysisRequest);
  void client.api.v1.overview.$get(overviewRequest);
  void client.api.v1.me.$get(identityRequest);
}
void checkClientInference;

describe('composed Hono RPC inference', () => {
  it('keeps ticket, conversation, lifecycle, analysis, overview, and identity types intact', () => {
    expectTypeOf<TicketDetailResponse>().toMatchTypeOf<TicketDetailSuccessResponse>();
    expectTypeOf<TicketDetailResponse>().not.toBeAny();
    expectTypeOf<TicketListResponse>().toMatchTypeOf<TicketListSuccessResponse>();
    expectTypeOf<TicketListResponse>().not.toBeAny();
    expectTypeOf<TicketCreateResponse>().toMatchTypeOf<TicketCreateSuccessResponse>();
    expectTypeOf<TicketCreateResponse>().not.toBeAny();
    expectTypeOf<TicketMessagesResponse>().toMatchTypeOf<TicketMessagesSuccessResponse>();
    expectTypeOf<TicketMessagesResponse>().not.toBeAny();
    expectTypeOf<TicketStatusResponse>().toMatchTypeOf<TicketStateChangeSuccessResponse>();
    expectTypeOf<TicketStatusResponse>().not.toBeAny();
    expectTypeOf<AnalysisResponse>().toMatchTypeOf<TicketAnalysisSubmissionSuccessResponse>();
    expectTypeOf<AnalysisResponse>().not.toBeAny();
    expectTypeOf<OverviewResponse>().toMatchTypeOf<SupportOverviewSuccessResponse>();
    expectTypeOf<OverviewResponse>().not.toBeAny();
    expectTypeOf<IdentityResponse>().toMatchTypeOf<CurrentUserSuccessResponse>();
    expectTypeOf<IdentityResponse>().not.toBeAny();
  });
});
