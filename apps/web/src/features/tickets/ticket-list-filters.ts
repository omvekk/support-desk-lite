import {
  ticketCategorySchema,
  ticketPrioritySchema,
  ticketStatusSchema,
} from "@repo/contracts";
import { z } from "zod";

export const ticketListFiltersSchema = z
  .object({
    status: ticketStatusSchema.nullable(),
    category: ticketCategorySchema.nullable(),
    priority: ticketPrioritySchema.nullable(),
    assigneeId: z.string().max(128).nullable(),
    search: z.string().trim().max(200),
  })
  .strict();

export type TicketListFilters = z.infer<typeof ticketListFiltersSchema>;

export function emptyTicketListFilters(): TicketListFilters {
  return {
    status: null,
    category: null,
    priority: null,
    assigneeId: null,
    search: "",
  };
}
