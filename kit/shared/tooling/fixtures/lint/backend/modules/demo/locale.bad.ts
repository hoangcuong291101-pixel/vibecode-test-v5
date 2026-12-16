// Bad: modules/ must not use toLocale*String or Intl.*Format.
export function formatDateBad(d: Date): string {
  const a = d.toLocaleDateString('vi-VN');
  const b = new Intl.NumberFormat('vi-VN').format(1000);
  return `${a}-${b}`;
}
