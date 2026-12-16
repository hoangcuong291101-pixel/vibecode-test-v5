import { describe, expect, it } from 'vitest';
import { normalise } from '../../utils/text';

describe('normalise', () => {
  it('removes Vietnamese accents and lowercases', () => {
    expect(normalise('Phở Bò Hà Nội')).toBe('pho bo ha noi');
    expect(normalise('Đường Láng')).toBe('duong lang');
  });
});
