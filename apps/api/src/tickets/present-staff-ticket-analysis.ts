import { type StaffTicketAnalysis, staffTicketAnalysisSchema } from '@repo/contracts';
import type { TicketAnalysisPresentationRow } from './ticket-analysis-presentation-row.js';

type StaffTicketAnalysisBasic = StaffTicketAnalysis['basic'];
type StaffTicketAnalysisReply = StaffTicketAnalysis['reply'];

function basicIsSaved(row: TicketAnalysisPresentationRow): boolean {
  return (
    row.basicCompletedAt !== null &&
    row.category !== null &&
    row.priority !== null &&
    typeof row.summary === 'string' &&
    row.summary.trim().length > 0
  );
}

function buildBasicPhase(row: TicketAnalysisPresentationRow): StaffTicketAnalysisBasic {
  if (basicIsSaved(row)) {
    return {
      status: 'completed',
      category: row.category as NonNullable<typeof row.category>,
      priority: row.priority as NonNullable<typeof row.priority>,
      summary: row.summary as string,
      completedAt: row.basicCompletedAt as string,
    };
  }
  if (row.status === 'pending') return { status: 'pending' };
  if (row.status === 'processing') return { status: 'processing' };
  if (row.status === 'failed') {
    return {
      status: 'failed',
      failureReason: row.failureReason ?? 'provider_unavailable',
    };
  }
  return { status: 'failed', failureReason: 'invalid_response' };
}

function buildReplyPhase(
  row: TicketAnalysisPresentationRow,
  basicSaved: boolean,
): StaffTicketAnalysisReply {
  if (!basicSaved) {
    return row.replyStatus === 'processing' ? { status: 'processing' } : { status: 'not_started' };
  }
  if (row.status === 'pending') {
    return row.replyStatus === 'processing' ? { status: 'processing' } : { status: 'not_started' };
  }
  if (row.status === 'processing') {
    switch (row.replyStatus) {
      case 'processing':
        return { status: 'processing' };
      case 'ready':
        if (row.suggestedReply?.trim()) {
          return { status: 'ready', suggestedReply: row.suggestedReply };
        }
        return { status: 'processing' };
      case 'insufficient_knowledge':
        return { status: 'insufficient_knowledge' };
      case 'failed':
        return {
          status: 'failed',
          failureReason: row.replyFailureReason ?? row.failureReason ?? 'provider_unavailable',
        };
      default:
        return { status: 'not_started' };
    }
  }
  if (row.status === 'completed') {
    switch (row.replyStatus) {
      case 'ready': {
        const text = row.suggestedReply?.trim();
        if (!text) return { status: 'failed', failureReason: 'invalid_response' };
        return { status: 'ready', suggestedReply: text };
      }
      case 'insufficient_knowledge':
        return { status: 'insufficient_knowledge' };
      case 'failed':
        return {
          status: 'failed',
          failureReason: row.replyFailureReason ?? row.failureReason ?? 'provider_unavailable',
        };
      case 'processing':
        return { status: 'processing' };
      case 'not_started': {
        const legacyReply = row.suggestedReply?.trim();
        if (legacyReply) return { status: 'ready', suggestedReply: legacyReply };
        return { status: 'insufficient_knowledge' };
      }
      default:
        return { status: 'insufficient_knowledge' };
    }
  }
  if (row.replyStatus === 'failed' || row.replyFailureReason) {
    return {
      status: 'failed',
      failureReason: row.replyFailureReason ?? row.failureReason ?? 'provider_unavailable',
    };
  }
  return { status: 'not_started' };
}

export function presentStaffTicketAnalysis(
  row: TicketAnalysisPresentationRow,
): StaffTicketAnalysis {
  const basicSaved = basicIsSaved(row);
  return staffTicketAnalysisSchema.parse({
    submissionId: row.submissionId,
    status: row.status,
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    finishedAt: row.finishedAt,
    basic: buildBasicPhase(row),
    reply: buildReplyPhase(row, basicSaved),
  });
}
