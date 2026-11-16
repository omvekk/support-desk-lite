import type { DatabaseClient } from '@repo/db';
import {
  ticket,
  ticketAnalysis,
  ticketEvent,
  ticketMessage,
} from '@repo/db';
import { inArray } from 'drizzle-orm';
import { allDemoTicketIds } from './demo-fixture-ids.js';

/** Removes deterministic demo ticket rows (and dependents) from an isolated test database. */
export async function purgeDemoTicketFixtures(database: DatabaseClient['db']): Promise<void> {
  const ticketIds = allDemoTicketIds();
  if (ticketIds.length === 0) return;

  await database.delete(ticketAnalysis).where(inArray(ticketAnalysis.ticketId, ticketIds));
  await database.delete(ticketMessage).where(inArray(ticketMessage.ticketId, ticketIds));
  await database.delete(ticketEvent).where(inArray(ticketEvent.ticketId, ticketIds));
  await database.delete(ticket).where(inArray(ticket.id, ticketIds));
}
