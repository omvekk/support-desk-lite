import type { TicketAnalysisFailure } from '@repo/contracts';
import type { DatabaseClient } from '@repo/db';
import { ticketAnalysis } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { type TicketAnalysisJobData, ticketAnalysisJobName } from './queue.js';

export type TicketAnalysisQueue = {
  add(
    name: typeof ticketAnalysisJobName,
    data: TicketAnalysisJobData,
    options?: { jobId: string },
  ): Promise<unknown>;
};

export type DetectedEnqueueFailure = {
  failureReason: TicketAnalysisFailure | null;
  createdAt: Date;
};

/**
 * Enqueues a committed analysis submission and records a detected enqueue
 * failure for that same submission. Callers must commit their ticket or
 * resubmission before calling this; the database and queue write is not atomic.
 *
 * Returns the persisted failure when the pending submission was marked failed,
 * or null when the job was enqueued or failure persistence was unavailable.
 */
export async function enqueueTicketAnalysis(options: {
  database: DatabaseClient['db'];
  analysisQueue: TicketAnalysisQueue | undefined;
  ticketId: string;
  submissionId: string;
}): Promise<DetectedEnqueueFailure | null> {
  try {
    if (!options.analysisQueue) throw new Error('Analysis queue is unavailable');
    await options.analysisQueue.add(
      ticketAnalysisJobName,
      { ticketId: options.ticketId, submissionId: options.submissionId },
      { jobId: options.submissionId },
    );
    return null;
  } catch {
    try {
      const [failed] = await options.database
        .update(ticketAnalysis)
        .set({
          status: 'failed',
          failureReason: 'provider_unavailable',
          finishedAt: new Date(),
        })
        .where(
          and(eq(ticketAnalysis.id, options.submissionId), eq(ticketAnalysis.status, 'pending')),
        )
        .returning({
          failureReason: ticketAnalysis.failureReason,
          createdAt: ticketAnalysis.createdAt,
        });
      if (!failed) return null;
      return { failureReason: failed.failureReason, createdAt: failed.createdAt };
    } catch {
      // The caller's committed ticket or submission stays available for diagnosis.
      return null;
    }
  }
}
