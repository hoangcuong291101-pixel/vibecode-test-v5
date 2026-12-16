import { describe, expect, it } from 'vitest';
import { normalise } from '../../utils/text';

describe('normalise Vietnamese search text', () => {
  it('removes diacritics, converts đ/Đ to d, and lowercases', () => {
    expect(normalise('Cà phê sữa đá')).toBe('ca phe sua da');
    expect(normalise('Đường Trắng ĐẶC BIỆT')).toBe('duong trang dac biet');
    expect(normalise('Nguyễn Văn Ẩn - 0912.345.678')).toBe('nguyen van an - 0912.345.678');
    expect(normalise('')).toBe('');
  });
});
