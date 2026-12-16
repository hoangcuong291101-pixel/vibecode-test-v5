/** Chuẩn hoá chuỗi tiếng Việt (bỏ dấu, đ -> d, chữ thường, gộp khoảng trắng) để tìm kiếm và so trùng. */
export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
