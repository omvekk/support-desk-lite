import {
  createTicketBasicAnalyzer,
  createTicketReplyAnalyzer,
  ticketBasicAnalysisOutputSchema,
  ticketReplyAnalysisOutputSchema,
} from '../analysis/analyzer.js';
import {
  opendesignProviderEnvSchema,
  qwenEmbeddingProviderEnvSchema,
} from '../config/worker-env.js';
import {
  createKnowledgeEmbedder,
  knowledgeEmbeddingBatchSize,
  knowledgeEmbeddingDimensions,
  knowledgeEmbeddingMaxParallelCalls,
} from './embedding.js';
import {
  buildKnowledgeProviderPreflight,
  isKnowledgeLiveValidationAuthorized,
  knowledgeLiveValidationEnvFlag,
} from './knowledge-provider-preflight.js';
import {
  chunksFromMatchedDocuments,
  observeRetrievalCalibration,
} from './knowledge-retrieval-calibration.js';
import {
  knowledgeValidationBatchPadding,
  knowledgeValidationDocuments,
  knowledgeValidationScenarios,
} from './knowledge-validation-corpus.js';
import {
  buildTicketRetrievalQueryText,
  publicKnowledgeRetrievalMaxCosineDistance,
} from './retrieve-public-knowledge-chunks.js';

function printUsage(): void {
  console.log(
    'Usage: corepack pnpm --filter @repo/api verify:knowledge --preflight\n' +
      '       KNOWLEDGE_LIVE_VALIDATION=1 corepack pnpm --filter @repo/api verify:knowledge --live\n' +
      '--preflight validates server configuration without provider requests. --live embeds a small fictional corpus, calibrates retrieval distances, and may use account quota.',
  );
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') {
    printUsage();
    return;
  }
  const mode = args[0];
  if (args.length !== 1 || (mode !== '--preflight' && mode !== '--live')) {
    console.error(
      'Choose exactly one explicit mode. No credentials were loaded and no provider request was sent.',
    );
    printUsage();
    process.exitCode = 2;
    return;
  }
  if (process.env.NODE_ENV !== 'production') await import('../config/load-env.js');

  if (process.env.BUSINESS_READ_ONLY !== 'false') {
    console.error(
      'Knowledge provider validation requires BUSINESS_READ_ONLY=false in a local or controlled writable environment. No provider request was sent.',
    );
    process.exitCode = 1;
    return;
  }

  const preflight = buildKnowledgeProviderPreflight(process.env, {
    liveCallsPlanned: mode === '--live' ? knowledgeValidationScenarios.length + 2 : 0,
  });
  if (!preflight.ok) {
    console.error(preflight.message);
    process.exitCode = 1;
    return;
  }

  console.log(JSON.stringify(preflight.report, null, 2));

  if (mode === '--preflight') {
    if (!preflight.embeddingApiKeyConfigured) {
      console.log(
        'QWEN_EMBEDDING_API_KEY is not configured. Set it in the explicit CLI process environment before --live.',
      );
    }
    if (!preflight.generationApiKeyConfigured) {
      console.log(
        'OPENDESIGN_API_KEY is not configured. Set it in the explicit CLI process environment before --live.',
      );
    }
    console.log('No provider request was sent.');
    return;
  }

  if (!isKnowledgeLiveValidationAuthorized(process.env)) {
    console.error(
      `Set ${knowledgeLiveValidationEnvFlag}=1 to authorize live embedding and generation calls. No provider request was sent.`,
    );
    process.exitCode = 1;
    return;
  }

  if (!preflight.embeddingApiKeyConfigured || !preflight.generationApiKeyConfigured) {
    console.error(
      'Both QWEN_EMBEDDING_API_KEY and OPENDESIGN_API_KEY must be configured for --live. No provider request was sent.',
    );
    process.exitCode = 1;
    return;
  }

  const embeddingConfig = qwenEmbeddingProviderEnvSchema.parse(process.env);
  const generationConfig = opendesignProviderEnvSchema.parse(process.env);
  const embed = createKnowledgeEmbedder({
    apiKey: embeddingConfig.QWEN_EMBEDDING_API_KEY,
    baseURL: embeddingConfig.QWEN_EMBEDDING_BASE_URL,
    model: embeddingConfig.QWEN_EMBEDDING_MODEL,
  });
  const analyzeBasic = createTicketBasicAnalyzer({
    apiKey: generationConfig.OPENDESIGN_API_KEY,
    baseURL: generationConfig.OPENDESIGN_API_BASE_URL,
    model: generationConfig.OPENDESIGN_MODEL,
  });
  const analyzeReply = createTicketReplyAnalyzer({
    apiKey: generationConfig.OPENDESIGN_API_KEY,
    baseURL: generationConfig.OPENDESIGN_API_BASE_URL,
    model: generationConfig.OPENDESIGN_MODEL,
  });

  const documentTexts = knowledgeValidationDocuments.map((document) => document.content);
  const batchInputs = [...documentTexts, ...knowledgeValidationBatchPadding];
  const embeddingStarted = performance.now();
  const batchEmbeddings = await embed(batchInputs);
  const embeddingDurationMs = Math.round(performance.now() - embeddingStarted);

  if (batchEmbeddings.length !== batchInputs.length) {
    console.error(
      JSON.stringify({
        event: 'embedding-failed',
        reason: 'unexpected_batch_length',
        detail: 'Raw provider diagnostics were omitted.',
      }),
    );
    process.exitCode = 1;
    return;
  }
  for (const vector of batchEmbeddings) {
    if (vector.length !== knowledgeEmbeddingDimensions) {
      console.error(
        JSON.stringify({
          event: 'embedding-failed',
          reason: 'invalid_dimensions',
          expectedDimensions: knowledgeEmbeddingDimensions,
          detail: 'Raw provider diagnostics were omitted.',
        }),
      );
      process.exitCode = 1;
      return;
    }
  }

  console.log(
    JSON.stringify(
      {
        event: 'embedding-batch',
        inputsEmbedded: batchInputs.length,
        embeddingDurationMs,
        embeddingBatchSize: knowledgeEmbeddingBatchSize,
        embeddingMaxParallelCalls: knowledgeEmbeddingMaxParallelCalls,
      },
      null,
      2,
    ),
  );

  const documentEmbeddings = new Map(
    knowledgeValidationDocuments.map((document, index) => [document.id, batchEmbeddings[index]!]),
  );

  const queryTexts = knowledgeValidationScenarios.map((scenario) =>
    buildTicketRetrievalQueryText({ subject: scenario.subject, description: scenario.description }),
  );
  const queryStarted = performance.now();
  const queryEmbeddingsList = await embed(queryTexts);
  const queryDurationMs = Math.round(performance.now() - queryStarted);
  const queryEmbeddings = new Map(
    knowledgeValidationScenarios.map((scenario, index) => [
      scenario.id,
      queryEmbeddingsList[index]!,
    ]),
  );

  console.log(
    JSON.stringify(
      {
        event: 'embedding-queries',
        queriesEmbedded: queryTexts.length,
        queryDurationMs,
      },
      null,
      2,
    ),
  );

  const calibration = observeRetrievalCalibration({
    scenarios: knowledgeValidationScenarios,
    documents: knowledgeValidationDocuments,
    queryEmbeddings,
    documentEmbeddings,
    threshold: publicKnowledgeRetrievalMaxCosineDistance,
  });

  console.log(
    JSON.stringify({ event: 'retrieval-calibration', observations: calibration }, null, 2),
  );

  const supportedScenario = knowledgeValidationScenarios.find(
    (scenario) => scenario.id === 'supported-chinese-export',
  );
  if (supportedScenario) {
    const queryEmbedding = queryEmbeddings.get(supportedScenario.id);
    const observation = calibration.find((entry) => entry.scenarioId === supportedScenario.id);
    if (queryEmbedding && observation && observation.qualifiesAtThreshold) {
      const chunks = chunksFromMatchedDocuments(
        knowledgeValidationDocuments,
        observation.matchedDocumentIds,
        documentEmbeddings,
        queryEmbedding,
      );
      const basicStarted = performance.now();
      const basic = ticketBasicAnalysisOutputSchema.parse(
        await analyzeBasic({
          subject: supportedScenario.subject,
          description: supportedScenario.description,
        }),
      );
      const basicDurationMs = Math.round(performance.now() - basicStarted);
      const replyStarted = performance.now();
      const reply = ticketReplyAnalysisOutputSchema.parse(
        await analyzeReply({
          ticket: {
            subject: supportedScenario.subject,
            description: supportedScenario.description,
          },
          chunks,
        }),
      );
      const replyDurationMs = Math.round(performance.now() - replyStarted);
      console.log(
        JSON.stringify(
          {
            event: 'generation-sample',
            scenario: supportedScenario.id,
            basicDurationMs,
            replyDurationMs,
            basic,
            reply,
          },
          null,
          2,
        ),
      );
    } else {
      console.log(
        JSON.stringify({
          event: 'generation-sample-skipped',
          scenario: supportedScenario.id,
          reason: 'no_qualifying_chunks_at_threshold',
          threshold: publicKnowledgeRetrievalMaxCosineDistance,
        }),
      );
    }
  }

  const unrelated = calibration.find((entry) => entry.scenarioId === 'unrelated-billing');
  console.log(
    JSON.stringify(
      {
        event: 'insufficient-knowledge-check',
        scenario: unrelated?.scenarioId ?? 'unrelated-billing',
        qualifiesAtThreshold: unrelated?.qualifiesAtThreshold ?? false,
        nearestDistance: unrelated?.nearestDistance ?? null,
      },
      null,
      2,
    ),
  );

  console.log(
    'Review retrieval-calibration distances against the configured threshold and generation-sample outcomes. ' +
      'This CLI validates production embedders/analyzers; it does not substitute ordinary Vitest coverage or claim natural-language correctness automatically.',
  );
}

main().catch(() => {
  console.error(
    'Knowledge provider validation could not start. Raw configuration and provider diagnostics were omitted.',
  );
  process.exitCode = 1;
});
