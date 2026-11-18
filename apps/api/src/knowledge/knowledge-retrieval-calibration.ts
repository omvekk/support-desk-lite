import { cosineDistance } from './cosine-distance.js';
import type {
  KnowledgeValidationDocument,
  KnowledgeValidationScenario,
} from './knowledge-validation-corpus.js';
import type { RetrievedPublicKnowledgeChunk } from './retrieve-public-knowledge-chunks.js';
import { publicKnowledgeRetrievalMaxCosineDistance } from './retrieve-public-knowledge-chunks.js';

export type RetrievalCalibrationObservation = {
  scenarioId: string;
  kind: KnowledgeValidationScenario['kind'];
  nearestDistance: number | null;
  qualifiesAtThreshold: boolean;
  matchedDocumentIds: string[];
  threshold: number;
};

export function rankDocumentsByDistance(
  queryEmbedding: number[],
  documents: KnowledgeValidationDocument[],
  documentEmbeddings: Map<string, number[]>,
  threshold: number = publicKnowledgeRetrievalMaxCosineDistance,
): { nearestDistance: number | null; matchedDocumentIds: string[] } {
  const matches = documents
    .map((document) => {
      const embedding = documentEmbeddings.get(document.id);
      if (!embedding) return null;
      const distance = cosineDistance(queryEmbedding, embedding);
      return distance <= threshold ? { id: document.id, distance } : null;
    })
    .filter((match): match is { id: string; distance: number } => match !== null)
    .sort((left, right) => left.distance - right.distance);

  return {
    nearestDistance:
      matches[0]?.distance ??
      (() => {
        let nearest: number | null = null;
        for (const document of documents) {
          const embedding = documentEmbeddings.get(document.id);
          if (!embedding) continue;
          const distance = cosineDistance(queryEmbedding, embedding);
          nearest = nearest === null || distance < nearest ? distance : nearest;
        }
        return nearest;
      })(),
    matchedDocumentIds: matches.map((match) => match.id),
  };
}

export function observeRetrievalCalibration(input: {
  scenarios: KnowledgeValidationScenario[];
  documents: KnowledgeValidationDocument[];
  queryEmbeddings: Map<string, number[]>;
  documentEmbeddings: Map<string, number[]>;
  threshold?: number;
}): RetrievalCalibrationObservation[] {
  const threshold = input.threshold ?? publicKnowledgeRetrievalMaxCosineDistance;
  return input.scenarios.map((scenario) => {
    const queryEmbedding = input.queryEmbeddings.get(scenario.id);
    if (!queryEmbedding) {
      return {
        scenarioId: scenario.id,
        kind: scenario.kind,
        nearestDistance: null,
        qualifiesAtThreshold: false,
        matchedDocumentIds: [],
        threshold,
      };
    }
    const ranking = rankDocumentsByDistance(
      queryEmbedding,
      input.documents,
      input.documentEmbeddings,
      threshold,
    );
    return {
      scenarioId: scenario.id,
      kind: scenario.kind,
      nearestDistance: ranking.nearestDistance,
      qualifiesAtThreshold: ranking.matchedDocumentIds.length > 0,
      matchedDocumentIds: ranking.matchedDocumentIds,
      threshold,
    };
  });
}

export function chunksFromMatchedDocuments(
  documents: KnowledgeValidationDocument[],
  matchedIds: string[],
  documentEmbeddings: Map<string, number[]>,
  queryEmbedding: number[],
): RetrievedPublicKnowledgeChunk[] {
  return matchedIds.flatMap((id) => {
    const document = documents.find((entry) => entry.id === id);
    const embedding = documentEmbeddings.get(id);
    if (!document || !embedding) return [];
    return [
      {
        content: document.content,
        sectionContext: document.sectionContext,
        distance: cosineDistance(queryEmbedding, embedding),
      },
    ];
  });
}
