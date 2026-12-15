import { describe, expect, it } from 'vitest';
import { fairnessReference, QUALITY_CHECK_SECONDS } from './simulation';

describe('illustrative controls', () => {
  it('camera quality check lasts five seconds', () => {
    expect(QUALITY_CHECK_SECONDS).toBe(5);
  });
  it('fairness lightness changes from 76 to 34', () => {
    expect(fairnessReference(1).lightness).toBe(76);
    expect(fairnessReference(6).lightness).toBe(34);
  });
  it.each([1, 2, 3, 4, 5, 6])('type %s preserves normalized a* 31.4', tone => {
    expect(fairnessReference(tone).aStar).toBe(31.4);
  });
});