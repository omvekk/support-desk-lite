import type { TicketCategory, TicketPriority } from "@repo/contracts";

export const ticketCategories: TicketCategory[] = [
  "account",
  "usage",
  "technical",
  "billing",
  "feature",
  "other",
];

export const ticketPriorities: TicketPriority[] = ["low", "medium", "high"];
