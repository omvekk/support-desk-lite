/** Cosine distance consistent with pgvector `<=>` for retrieval calibration. */
export function cosineDistance(left: number[], right: number[]): number {
  if (left.length !== right.length) {
    throw new Error('Embeddings must have the same dimensions');
  }
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index] ?? 0;
    const b = right[index] ?? 0;
    dot += a * b;
    leftNorm += a * a;
    rightNorm += b * b;
  }
  const denominator = Math.sqrt(leftNorm) * Math.sqrt(rightNorm);
  if (denominator === 0) return 1;
  return 1 - dot / denominator;
}

export function nearestCosineDistance(
  queryEmbedding: number[],
  documentEmbeddings: number[][],
): number | null {
  if (documentEmbeddings.length === 0) return null;
  return documentEmbeddings.reduce(
    (nearest, candidate) => {
      const distance = cosineDistance(queryEmbedding, candidate);
      return nearest === null || distance < nearest ? distance : nearest;
    },
    null as number | null,
  );
}
