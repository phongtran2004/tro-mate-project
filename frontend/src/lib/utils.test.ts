import { describe, it, expect } from 'vitest';
import { cn, slugify, formatCurrency } from './utils';

describe('Frontend Utils', () => {
  it('cn should merge class names correctly', () => {
    const result = cn('px-2 py-1', 'bg-blue-500', { 'text-white': true, 'opacity-50': false });
    expect(result).toBe('px-2 py-1 bg-blue-500 text-white');
  });

  it('slugify should format Vietnamese text correctly', () => {
    const result = slugify('Phòng Trọ Giá Rẻ Quận 1');
    expect(result).toBe('phong-tro-gia-re-quan-1');
  });

  it('formatCurrency should format number to VND correctly', () => {
    const formatted = formatCurrency(5000000);
    expect(formatted).toContain('5.000.000');
    expect(formatted).toContain('đ');
  });
});
