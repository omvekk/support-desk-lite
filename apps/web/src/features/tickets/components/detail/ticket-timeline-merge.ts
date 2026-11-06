import type { TicketDetail, TicketMessages } from "@repo/contracts";

type StaffDetail = Extract<TicketDetail, { viewerRole: "agent" | "admin" }>;
type TicketMessage = TicketMessages["messages"][number];

export type TicketTimelineItem =
  | {
      kind: "message";
      createdAt: string;
      id: string;
      message: TicketMessage;
    }
  | {
      kind: "event";
      createdAt: string;
      id: string;
      event: TicketDetail["events"][number];
    };

/**
 * Conversation rows keep their existing order: oldest first, messages before
 * events on a tie, then id as the stable tiebreaker.
 */
export function mergeTicketTimeline(
  detail: Pick<StaffDetail, "events"> | null | undefined,
  messages: TicketMessage[],
): TicketTimelineItem[] {
  if (!detail) return [];
  return [
    ...messages.map((message) => ({
      kind: "message" as const,
      createdAt: message.createdAt,
      id: message.id,
      message,
    })),
    ...detail.events.map((event) => ({
      kind: "event" as const,
      createdAt: event.createdAt,
      id: event.id,
      event,
    })),
  ].sort(
    (left, right) =>
      new Date(left.createdAt).getTime() -
        new Date(right.createdAt).getTime() ||
      (left.kind === right.kind
        ? left.id.localeCompare(right.id)
        : left.kind === "message"
          ? -1
          : 1),
  );
}
