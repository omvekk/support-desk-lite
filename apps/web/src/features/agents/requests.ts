import type {
  AgentAccount,
  AgentAccountCreateRequest,
  AgentAccountDisable,
  AgentAccountEnable,
  AgentAccountList,
  AgentAccountListQuery,
  AgentAccountPasswordResetRequest,
  AgentAccountUpdateRequest,
} from "@repo/contracts";
import {
  agentAccountCreateSuccessResponseSchema,
  agentAccountDisableSuccessResponseSchema,
  agentAccountEnableSuccessResponseSchema,
  agentAccountListSuccessResponseSchema,
  agentAccountPasswordResetSuccessResponseSchema,
  agentAccountUpdateSuccessResponseSchema,
} from "@repo/contracts";
import { requestWithApiClient } from "@/lib/api/http-client";

export function fetchAgentAccounts(
  baseUrl: string,
  query: AgentAccountListQuery,
  signal?: AbortSignal,
) {
  return requestWithApiClient<AgentAccountList>(
    baseUrl,
    (client) =>
      client.api.v1.agents.$get(
        {
          query: {
            status: query.status,
            ...(query.search ? { search: query.search } : {}),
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
    agentAccountListSuccessResponseSchema,
  );
}

export function createAgentAccount(
  baseUrl: string,
  body: AgentAccountCreateRequest,
) {
  return requestWithApiClient<AgentAccount>(
    baseUrl,
    (client) =>
      client.api.v1.agents.$post(
        { json: body },
        { init: { credentials: "include" } },
      ),
    agentAccountCreateSuccessResponseSchema,
  );
}

export function updateAgentAccount(
  baseUrl: string,
  agentId: string,
  body: AgentAccountUpdateRequest,
) {
  return requestWithApiClient<AgentAccount>(
    baseUrl,
    (client) =>
      client.api.v1.agents[":agentId"].$patch(
        { param: { agentId }, json: body },
        { init: { credentials: "include" } },
      ),
    agentAccountUpdateSuccessResponseSchema,
  );
}

export function resetAgentAccountPassword(
  baseUrl: string,
  agentId: string,
  body: AgentAccountPasswordResetRequest,
) {
  return requestWithApiClient<AgentAccount>(
    baseUrl,
    (client) =>
      client.api.v1.agents[":agentId"].password.$post(
        { param: { agentId }, json: body },
        { init: { credentials: "include" } },
      ),
    agentAccountPasswordResetSuccessResponseSchema,
  );
}

export function disableAgentAccount(baseUrl: string, agentId: string) {
  return requestWithApiClient<AgentAccountDisable>(
    baseUrl,
    (client) =>
      client.api.v1.agents[":agentId"].disable.$post(
        { param: { agentId } },
        { init: { credentials: "include" } },
      ),
    agentAccountDisableSuccessResponseSchema,
  );
}

export function enableAgentAccount(baseUrl: string, agentId: string) {
  return requestWithApiClient<AgentAccountEnable>(
    baseUrl,
    (client) =>
      client.api.v1.agents[":agentId"].enable.$post(
        { param: { agentId } },
        { init: { credentials: "include" } },
      ),
    agentAccountEnableSuccessResponseSchema,
  );
}
