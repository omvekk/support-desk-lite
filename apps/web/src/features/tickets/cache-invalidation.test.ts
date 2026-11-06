import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  invalidateTicketData,
  invalidateTicketLists,
  ticketQueryKeys,
} from "./query-keys";

function seed(client: QueryClient, key: readonly unknown[]) {
  client.setQueryData(key, {});
  return key;
}

describe("ticket cache invalidation", () => {
  it("refreshes detail, messages, and every cached list page for the active user", async () => {
    const client = new QueryClient();
    const detail = seed(client, ticketQueryKeys.detail("user-1", "ticket-1"));
    const messages = seed(
      client,
      ticketQueryKeys.messages("user-1", "ticket-1"),
    );
    const firstPage = seed(client, ticketQueryKeys.list("user-1", 1, null));
    const secondPage = seed(client, ticketQueryKeys.list("user-1", 2, null));
    const otherTicketDetail = seed(
      client,
      ticketQueryKeys.detail("user-1", "ticket-2"),
    );
    const assignableAgents = seed(
      client,
      ticketQueryKeys.assignableAgents("user-1", "ticket-1"),
    );
    const overview = seed(client, ["tickets", "user-1", "overview"]);
    const otherUserList = seed(client, ticketQueryKeys.list("user-2", 1, null));

    await invalidateTicketData(client, "user-1", "ticket-1");

    for (const key of [detail, messages, firstPage, secondPage]) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }
    for (const key of [
      otherTicketDetail,
      assignableAgents,
      overview,
      otherUserList,
    ]) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(false);
    }
    client.clear();
  });

  it("refreshes only the active user's ticket lists after creation", async () => {
    const client = new QueryClient();
    const firstPage = seed(client, ticketQueryKeys.list("user-1", 1, null));
    const secondPage = seed(client, ticketQueryKeys.list("user-1", 2, null));
    const detail = seed(client, ticketQueryKeys.detail("user-1", "ticket-1"));
    const otherUserList = seed(client, ticketQueryKeys.list("user-2", 1, null));

    await invalidateTicketLists(client, "user-1");

    expect(client.getQueryState(firstPage)?.isInvalidated).toBe(true);
    expect(client.getQueryState(secondPage)?.isInvalidated).toBe(true);
    expect(client.getQueryState(detail)?.isInvalidated).toBe(false);
    expect(client.getQueryState(otherUserList)?.isInvalidated).toBe(false);
    client.clear();
  });

  it("keeps anonymous detail and message refresh away from every user's lists", async () => {
    const client = new QueryClient();
    const detail = seed(client, ticketQueryKeys.detail("", "ticket-1"));
    const messages = seed(client, ticketQueryKeys.messages("", "ticket-1"));
    const userList = seed(client, ticketQueryKeys.list("user-1", 1, null));

    await invalidateTicketData(client, "", "ticket-1");

    expect(client.getQueryState(detail)?.isInvalidated).toBe(true);
    expect(client.getQueryState(messages)?.isInvalidated).toBe(true);
    expect(client.getQueryState(userList)?.isInvalidated).toBe(false);
    client.clear();
  });
});
