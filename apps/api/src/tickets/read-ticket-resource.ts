import type { CurrentUser, TicketStatus } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket } from '@repo/db';
import { and, eq } from 'drizzle-orm';

export type TicketResource = {
  id: string;
  customerId: string;
  assigneeId: string | null;
  status: TicketStatus;
};

/**
 * Reads only the resource scope and lifecycle state needed to prepare a ticket command.
 *
 * Customer and Agent reads are filtered by ownership and current assignment respectively, matching
 * the full detail reader. This is a precheck read, not a write guarantee: command execution still
 * locks the row, rereads the current resource, applies conditional writes, and evaluates CASL.
 * It intentionally avoids ticket events, analysis records, and presentation DTOs.
 */
export async function readTicketResource(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
): Promise<TicketResource | null> {
  const scope = [eq(ticket.id, ticketId)];
  if (currentUser.role === 'customer') scope.push(eq(ticket.customerId, currentUser.id));
  if (currentUser.role === 'agent') scope.push(eq(ticket.assigneeId, currentUser.id));

  const [resource] = await database
    .select({
      id: ticket.id,
      customerId: ticket.customerId,
      assigneeId: ticket.assigneeId,
      status: ticket.status,
    })
    .from(ticket)
    .where(and(...scope))
    .limit(1);

  return resource ?? null;
}
