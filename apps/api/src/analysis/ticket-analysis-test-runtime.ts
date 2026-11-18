import { knowledgeEmbeddingDimensions } from '../knowledge/embedding.js';
import type { RetrievedPublicKnowledgeChunk } from '../knowledge/retrieve-public-knowledge-chunks.js';
import type { TicketBasicAnalysisOutput, TicketReplyAnalysisOutput } from './analyzer.js';
import type { TicketAnalysisRuntime } from './worker.js';

const defaultChunks: RetrievedPublicKnowledgeChunk[] = [
  { content: 'Deterministic knowledge chunk for tests.', sectionContext: 'Testing', distance: 0 },
];

const defaultBasic: TicketBasicAnalysisOutput = {
  category: 'technical',
  priority: 'high',
  summary: 'Deterministic summary.',
};

const defaultReply: TicketReplyAnalysisOutput = {
  outcome: 'supported',
  suggestedReply: 'Deterministic grounded reply.',
};

export function createTicketAnalysisTestRuntime(options: {
  basic?: TicketBasicAnalysisOutput;
  basicFn?: TicketAnalysisRuntime['analyzeBasic'];
  reply?: TicketReplyAnalysisOutput;
  replyFn?: TicketAnalysisRuntime['analyzeReply'];
  chunks?: RetrievedPublicKnowledgeChunk[];
  embedTicketInput?: TicketAnalysisRuntime['embedTicketInput'];
}): TicketAnalysisRuntime {
  const analyzeBasic = options.basicFn ?? (async () => options.basic ?? defaultBasic);
  const analyzeReply = options.replyFn ?? (async () => options.reply ?? defaultReply);

  return {
    analyzeBasic,
    analyzeReply,
    embedTicketInput:
      options.embedTicketInput ??
      (async () => Array.from({ length: knowledgeEmbeddingDimensions }, () => 0)),
    retrievePublicChunks: async () => options.chunks ?? defaultChunks,
  };
}
