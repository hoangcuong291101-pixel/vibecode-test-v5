// Vietnamese number grouping (1.000.000) for money shown in the UI. Template-owned until kit/shared has a money helper.
export function formatNumberVi(amount: number): string {
  return amount.toLocaleString('vi-VN');
}
