import type { z } from 'zod';
import type {
  ticketAnalysisFailureSchema,
  ticketAnalysisReplyStatusSchema,
  ticketAnalysisStatusSchema,
  ticketCategorySchema,
  ticketPrioritySchema,
} from './schemas.js';

export type TicketAnalysisPresentationRow = {
  submissionId: string;
  status: z.infer<typeof ticketAnalysisStatusSchema>;
  category: z.infer<typeof ticketCategorySchema> | null;
  priority: z.infer<typeof ticketPrioritySchema> | null;
  summary: string | null;
  suggestedReply: string | null;
  failureReason: z.infer<typeof ticketAnalysisFailureSchema> | null;
  replyFailureReason: z.infer<typeof ticketAnalysisFailureSchema> | null;
  replyStatus: z.infer<typeof ticketAnalysisReplyStatusSchema>;
  basicCompletedAt: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
};
