import { describe, expect, it } from 'vitest';
import { createDeterministicKnowledgeEmbedder } from './embedding.js';
import {
  observeRetrievalCalibration,
  rankDocumentsByDistance,
} from './knowledge-retrieval-calibration.js';
import {
  knowledgeValidationDocuments,
  knowledgeValidationScenarios,
} from './knowledge-validation-corpus.js';

const threshold = 0.45;

describe('knowledge retrieval calibration observations', () => {
  it('marks identical document text as qualifying and unrelated queries as non-qualifying', async () => {
    const embed = createDeterministicKnowledgeEmbedder();
    const documentEmbeddings = new Map(
      await Promise.all(
        knowledgeValidationDocuments.map(async (document) => {
          const [vector] = await embed([document.content]);
          return [document.id, vector!] as const;
        }),
      ),
    );

    const exportDocument = knowledgeValidationDocuments.find(
      (document) => document.id === 'csv-export-timeout',
    );
    const unrelated = knowledgeValidationScenarios.find(
      (scenario) => scenario.id === 'unrelated-billing',
    );
    expect(exportDocument).toBeDefined();
    expect(unrelated).toBeDefined();

    const [[exactQuery], [unrelatedQuery]] = await Promise.all([
      embed([exportDocument!.content]),
      embed([`${unrelated!.subject}\n\n${unrelated!.description}`]),
    ]);

    const exactRanking = rankDocumentsByDistance(
      exactQuery!,
      knowledgeValidationDocuments,
      documentEmbeddings,
      threshold,
    );
    expect(exactRanking.matchedDocumentIds).toContain('csv-export-timeout');

    const unrelatedRanking = rankDocumentsByDistance(
      unrelatedQuery!,
      knowledgeValidationDocuments,
      documentEmbeddings,
      threshold,
    );
    expect(unrelatedRanking.matchedDocumentIds).toEqual([]);

    const observations = observeRetrievalCalibration({
      scenarios: [
        {
          id: 'exact-document',
          languageCase: 'english',
          kind: 'supported',
          subject: exportDocument!.content,
          description: '',
          expectedDocumentIds: ['csv-export-timeout'],
        },
        unrelated!,
      ],
      documents: knowledgeValidationDocuments,
      queryEmbeddings: new Map([
        ['exact-document', exactQuery!],
        [unrelated!.id, unrelatedQuery!],
      ]),
      documentEmbeddings,
      threshold,
    });

    expect(
      observations.find((entry) => entry.scenarioId === 'exact-document')?.qualifiesAtThreshold,
    ).toBe(true);
    expect(
      observations.find((entry) => entry.scenarioId === unrelated!.id)?.qualifiesAtThreshold,
    ).toBe(false);
  });
});
