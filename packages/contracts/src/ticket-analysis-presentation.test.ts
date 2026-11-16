import { describe, expect, it } from 'vitest';
import { presentStaffTicketAnalysis } from './ticket-analysis-presentation.js';

const timestamps = {
  createdAt: '2026-11-03T08:30:00.000Z',
  startedAt: '2026-11-03T08:30:05.000Z',
  finishedAt: '2026-11-03T08:30:45.000Z',
  basicCompletedAt: '2026-11-03T08:30:20.000Z',
};

const submissionId = '123e4567-e89b-42d3-a456-426614174001';

const base = {
  submissionId,
  category: 'technical' as const,
  priority: 'high' as const,
  summary: 'Export fails when filtering dates.',
  suggestedReply: 'Thanks for reporting the export issue.',
  failureReason: null,
  replyFailureReason: null,
  replyStatus: 'ready' as const,
  basicCompletedAt: timestamps.basicCompletedAt,
  createdAt: timestamps.createdAt,
  startedAt: timestamps.startedAt,
  finishedAt: timestamps.finishedAt,
};

describe('presentStaffTicketAnalysis', () => {
  it('maps a pending submission to independent basic and reply progress', () => {
    expect(
      presentStaffTicketAnalysis({
        ...base,
        status: 'pending',
        category: null,
        priority: null,
        summary: null,
        suggestedReply: null,
        basicCompletedAt: null,
        replyStatus: 'not_started',
        startedAt: null,
        finishedAt: null,
      }),
    ).toEqual({
      submissionId,
      status: 'pending',
      createdAt: timestamps.createdAt,
      startedAt: null,
      finishedAt: null,
      basic: { status: 'pending' },
      reply: { status: 'not_started' },
    });
  });

  it('maps a successful single-call result to completed basic and ready reply', () => {
    expect(
      presentStaffTicketAnalysis({
        ...base,
        status: 'completed',
      }),
    ).toEqual({
      submissionId,
      status: 'completed',
      createdAt: timestamps.createdAt,
      startedAt: timestamps.startedAt,
      finishedAt: timestamps.finishedAt,
      basic: {
        status: 'completed',
        category: 'technical',
        priority: 'high',
        summary: base.summary,
        completedAt: timestamps.basicCompletedAt,
      },
      reply: {
        status: 'ready',
        suggestedReply: base.suggestedReply,
      },
    });
  });

  it('keeps retained basic fields when reply knowledge is insufficient', () => {
    expect(
      presentStaffTicketAnalysis({
        ...base,
        status: 'completed',
        suggestedReply: null,
        replyStatus: 'insufficient_knowledge',
      }),
    ).toMatchObject({
      status: 'completed',
      basic: { status: 'completed', summary: base.summary },
      reply: { status: 'insufficient_knowledge' },
    });
  });

  it('represents reply-stage technical failure after basic completion', () => {
    expect(
      presentStaffTicketAnalysis({
        ...base,
        status: 'failed',
        suggestedReply: null,
        replyStatus: 'failed',
        replyFailureReason: 'timed_out',
      }),
    ).toMatchObject({
      status: 'failed',
      basic: { status: 'completed' },
      reply: { status: 'failed', failureReason: 'timed_out' },
    });
  });

  it('copies basic output for a manual technical retry presentation', () => {
    const presented = presentStaffTicketAnalysis({
      ...base,
      status: 'pending',
      suggestedReply: null,
      replyStatus: 'not_started',
      startedAt: null,
      finishedAt: null,
    });
    expect(presented.basic).toMatchObject({ status: 'completed', summary: base.summary });
    expect(presented.reply).toEqual({ status: 'not_started' });
  });
});
