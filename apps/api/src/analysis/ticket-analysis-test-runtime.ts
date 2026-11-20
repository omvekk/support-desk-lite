import { knowledgeEmbeddingDimensions } from '../knowledge/embedding.js';
import type { RetrievedPublicKnowledgeChunk } from '../knowledge/retrieve-public-knowledge-chunks.js';
import type { TicketBasicAnalysisOutput, TicketReplyAnalysisOutput } from './analyzer.js';
import type {
  TicketAnalysisProvider,
  TicketAnalysisRetrievalContext,
  TicketAnalysisRuntime,
} from './worker.js';

const defaultChunks: RetrievedPublicKnowledgeChunk[] = [
  { content: 'Deterministic knowledge chunk for tests.', sectionContext: 'Testing', distance: 0 },
];

const defaultActivationId = '00000000-0000-4000-8000-000000000003';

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
  basicFn?: TicketAnalysisProvider['analyzeBasic'];
  reply?: TicketReplyAnalysisOutput;
  replyFn?: TicketAnalysisProvider['analyzeReply'];
  loadAnalysisProvider?: TicketAnalysisRuntime['loadAnalysisProvider'];
  chunks?: RetrievedPublicKnowledgeChunk[];
  embedTicketInput?: TicketAnalysisRetrievalContext['embedTicketInput'];
  retrievalContext?: TicketAnalysisRetrievalContext | null;
}): TicketAnalysisRuntime {
  const analyzeBasic = options.basicFn ?? (async () => options.basic ?? defaultBasic);
  const analyzeReply = options.replyFn ?? (async () => options.reply ?? defaultReply);

  return {
    loadAnalysisProvider:
      options.loadAnalysisProvider ?? (async () => ({ analyzeBasic, analyzeReply })),
    loadRetrievalContext: async () => {
      if (options.retrievalContext === null) return null;
      return (
        options.retrievalContext ?? {
          activationId: defaultActivationId,
          embedTicketInput:
            options.embedTicketInput ??
            (async () => Array.from({ length: knowledgeEmbeddingDimensions }, () => 0)),
          retrievePublicChunks: async () => options.chunks ?? defaultChunks,
        }
      );
    },
  };
}
