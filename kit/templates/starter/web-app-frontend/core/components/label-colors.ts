import type { LabelColor } from '../api/types';

// The 8 label and team colors (labels spec §1). Class names are written out in full so Tailwind finds them;
// the colors themselves come from the --label-<key>-* tokens in styles/theme.css.
export const LABEL_COLORS: LabelColor[] = ['gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple'];

export const COLOR_NAMES: Record<LabelColor, string> = {
  gray: 'Xám',
  red: 'Đỏ',
  orange: 'Cam',
  yellow: 'Vàng',
  green: 'Xanh lá',
  teal: 'Xanh ngọc',
  blue: 'Xanh dương',
  purple: 'Tím',
};

// Pastel pair for chips, avatars and the status trigger.
export const COLOR_TONE: Record<LabelColor, string> = {
  gray: 'bg-label-gray-bg text-label-gray-ink',
  red: 'bg-label-red-bg text-label-red-ink',
  orange: 'bg-label-orange-bg text-label-orange-ink',
  yellow: 'bg-label-yellow-bg text-label-yellow-ink',
  green: 'bg-label-green-bg text-label-green-ink',
  teal: 'bg-label-teal-bg text-label-teal-ink',
  blue: 'bg-label-blue-bg text-label-blue-ink',
  purple: 'bg-label-purple-bg text-label-purple-ink',
};

// Strong square used for a team or list.
export const COLOR_SWATCH: Record<LabelColor, string> = {
  gray: 'bg-label-gray-swatch',
  red: 'bg-label-red-swatch',
  orange: 'bg-label-orange-swatch',
  yellow: 'bg-label-yellow-swatch',
  green: 'bg-label-green-swatch',
  teal: 'bg-label-teal-swatch',
  blue: 'bg-label-blue-swatch',
  purple: 'bg-label-purple-swatch',
};
