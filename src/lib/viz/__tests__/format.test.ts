import { describe, expect, it } from 'vitest';

import { formatMillionsAsBillions } from '../format';

describe('GDP axis formatting', () => {
  it('converts million euro to billion euro without losing small values', () => {
    expect(formatMillionsAsBillions(200_000)).toBe('200');
    expect(formatMillionsAsBillions(500)).toBe('0.5');
    expect(formatMillionsAsBillions(1_234_500)).toBe('1,234.5');
  });
});
