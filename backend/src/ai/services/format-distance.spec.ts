import { describe, expect, it } from 'vitest';
import { formatDistanceLabel } from './ai-copilot.service';

describe('formatDistanceLabel', () => {
  it('shows metres below one kilometre instead of "~0 km"', () => {
    expect(formatDistanceLabel(0)).toBe('~50 m');
    expect(formatDistanceLabel(0.04)).toBe('~50 m');
    expect(formatDistanceLabel(0.31)).toBe('~300 m');
    expect(formatDistanceLabel(0.98)).toBe('~1,0 km');
  });

  it('shows kilometres with one decimal from one kilometre up', () => {
    expect(formatDistanceLabel(1)).toBe('~1,0 km');
    expect(formatDistanceLabel(2.345)).toBe('~2,3 km');
  });

  it('returns an empty label for an unusable value', () => {
    expect(formatDistanceLabel(Number.NaN)).toBe('');
  });
});
