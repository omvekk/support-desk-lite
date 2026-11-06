import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchTicketDetail,
  fetchTicketList,
  updateTicketFields,
} from "./requests";

const baseUrl = "http://api.test";

function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json(
      {
        success: false,
        error: { code: "NOT_FOUND", message: "Resource not found" },
        meta: { requestId: "request-123" },
      },
      { status: 404 },
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function initOf(fetchMock: ReturnType<typeof stubFetch>) {
  return fetchMock.mock.calls[0]?.[1] ?? {};
}

describe("ticket requests", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps read requests uncached, credentialed, and abortable", async () => {
    const fetchMock = stubFetch();
    const controller = new AbortController();

    await fetchTicketDetail(baseUrl, "ticket-1", controller.signal).catch(
      () => undefined,
    );
    await fetchTicketList(
      baseUrl,
      { page: "1", pageSize: "10" },
      controller.signal,
    ).catch(() => undefined);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const call of fetchMock.mock.calls) {
      expect(call[1]).toMatchObject({
        cache: "no-store",
        credentials: "include",
        signal: controller.signal,
      });
    }
  });

  it("leaves write requests credential-only", async () => {
    const fetchMock = stubFetch();

    await updateTicketFields(baseUrl, "ticket-1", {
      category: "technical",
      priority: "high",
    }).catch(() => undefined);

    expect(initOf(fetchMock)).toMatchObject({ credentials: "include" });
    expect(initOf(fetchMock)).not.toHaveProperty("cache");
    expect(initOf(fetchMock)).not.toHaveProperty("signal");
  });
});
