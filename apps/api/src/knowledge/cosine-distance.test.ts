import { describe, expect, it } from 'vitest';
import { cosineDistance, nearestCosineDistance } from './cosine-distance.js';

describe('cosine distance calibration', () => {
  it('returns zero distance for identical vectors', () => {
    const vector = [1, 0, 0];
    expect(cosineDistance(vector, vector)).toBeCloseTo(0, 8);
  });

  it('picks the nearest document embedding', () => {
    const query = [1, 0, 0];
    const near = [0.99, 0.01, 0];
    const far = [0, 1, 0];
    expect(nearestCosineDistance(query, [far, near])).toBeCloseTo(cosineDistance(query, near), 8);
  });
});
