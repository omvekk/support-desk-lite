import { subject } from '@casl/ability';
import type { CurrentUser, TicketAnalysisSubmission } from '@repo/contracts';
import { ticketAnalysisSubmissionSchema } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticket, ticketAnalysis, user } from '@repo/db';
import { and, desc, eq } from 'drizzle-orm';
import { defineBusinessAbility } from '../authorization/ability.js';

export type ResubmitTicketAnalysisResult =
  | { status: 'not_found' }
  | { status: 'forbidden' }
  | { status: 'inactive_user' }
  | { status: 'read_only' }
  | { status: 'closed' }
  | { status: 'conflict' }
  | { status: 'submitted'; submission: TicketAnalysisSubmission };

export async function resubmitTicketAnalysis(
  database: DatabaseClient['db'],
  ticketId: string,
  currentUser: CurrentUser,
  businessWritesAllowed: boolean,
): Promise<ResubmitTicketAnalysisResult> {
  return database.transaction(async (transaction) => {
    const [activeUser] = await transaction
      .select({ id: user.id })
      .from(user)
      .where(
        and(
          eq(user.id, currentUser.id),
          eq(user.role, currentUser.role),
          eq(user.status, 'active'),
        ),
      )
      .for('share')
      .limit(1);
    if (!activeUser) return { status: 'inactive_user' };

    const [currentTicket] = await transaction
      .select({
        id: ticket.id,
        customerId: ticket.customerId,
        assigneeId: ticket.assigneeId,
        status: ticket.status,
      })
      .from(ticket)
      .where(eq(ticket.id, ticketId))
      .for('update')
      .limit(1);
    if (!currentTicket) return { status: 'not_found' };

    const ability = defineBusinessAbility(currentUser);
    const resource = subject('Ticket', currentTicket);
    if (!ability.can('read', resource)) return { status: 'not_found' };
    if (!ability.can('resubmitAnalysis', resource)) {
      return currentTicket.status === 'closed' ? { status: 'closed' } : { status: 'forbidden' };
    }
    if (currentTicket.status === 'closed') return { status: 'closed' };
    if (!businessWritesAllowed) return { status: 'read_only' };

    const [latestAnalysis] = await transaction
      .select({
        id: ticketAnalysis.id,
        status: ticketAnalysis.status,
        createdAt: ticketAnalysis.createdAt,
        category: ticketAnalysis.category,
        priority: ticketAnalysis.priority,
        summary: ticketAnalysis.summary,
        basicCompletedAt: ticketAnalysis.basicCompletedAt,
      })
      .from(ticketAnalysis)
      .where(eq(ticketAnalysis.ticketId, ticketId))
      .orderBy(desc(ticketAnalysis.createdAt), desc(ticketAnalysis.id))
      .for('update')
      .limit(1);
    if (latestAnalysis?.status !== 'failed') {
      return { status: 'conflict' };
    }

    const createdAt = new Date(Math.max(Date.now(), latestAnalysis.createdAt.getTime() + 1));
    const basicCopied =
      latestAnalysis.basicCompletedAt !== null &&
      latestAnalysis.category !== null &&
      latestAnalysis.priority !== null &&
      typeof latestAnalysis.summary === 'string' &&
      latestAnalysis.summary.trim().length > 0;
    const [newAnalysis] = await transaction
      .insert(ticketAnalysis)
      .values({
        ticketId,
        status: 'pending',
        createdAt,
        replyStatus: 'not_started',
        ...(basicCopied
          ? {
              category: latestAnalysis.category,
              priority: latestAnalysis.priority,
              summary: latestAnalysis.summary,
              basicCompletedAt: latestAnalysis.basicCompletedAt,
            }
          : {}),
      })
      .returning({
        id: ticketAnalysis.id,
        status: ticketAnalysis.status,
        failureReason: ticketAnalysis.failureReason,
        createdAt: ticketAnalysis.createdAt,
      });
    if (!newAnalysis) throw new Error('Ticket analysis resubmission was not created');

    return {
      status: 'submitted',
      submission: ticketAnalysisSubmissionSchema.parse({
        ticketId,
        submissionId: newAnalysis.id,
        status: newAnalysis.status,
        failureReason: newAnalysis.failureReason,
        createdAt: newAnalysis.createdAt.toISOString(),
      }),
    };
  });
}
