import { describe, expect, it } from 'vitest';
import { escapeLikePattern } from './escape-like-pattern.js';

describe('escapeLikePattern', () => {
  it('escapes PostgreSQL LIKE metacharacters literally', () => {
    expect(escapeLikePattern('50% off\\path_neat')).toBe('50\\% off\\\\path\\_neat');
  });
});
