import { describe, expect, it } from 'vitest';

import { formatMillionsAsBillions, formatPercentagePointChange } from '../format';

describe('GDP axis formatting', () => {
  it('converts million euro to billion euro without losing small values', () => {
    expect(formatMillionsAsBillions(200_000)).toBe('200');
    expect(formatMillionsAsBillions(500)).toBe('0.5');
    expect(formatMillionsAsBillions(1_234_500)).toBe('1,234.5');
  });

  describe('inflation change formatting', () => {
    it('shows changes in percentage points, including zero and negative rates', () => {
      expect(formatPercentagePointChange(-0.2, 0.1)).toBe('+0.3 pp');
      expect(formatPercentagePointChange(5.2, 3.7)).toBe('−1.5 pp');
      expect(formatPercentagePointChange(0, 0)).toBe('±0 pp');
    });
  });
});
