import { formatNumberVi } from '../../core/helpers/money';

export function formatVnd(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return '';
  return `${formatNumberVi(amount)} đ`;
}

export function formatSalaryRange(min: number | null, max: number | null, visible: boolean): string {
  if (!visible || (min == null && max == null)) return 'Thoả thuận';
  const toM = (v: number) => (v >= 1_000_000 ? `${Number((v / 1_000_000).toFixed(1))} triệu` : formatVnd(v));
  if (min != null && max != null) return `${toM(min).replace(' triệu', '')}–${toM(max)}`;
  if (min != null) return `Từ ${toM(min)}`;
  return `Đến ${toM(max!)}`;
}

export function formatVnDate(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return '';
  const datePart = isoOrDate.slice(0, 10);
  const [y, m, d] = datePart.split('-');
  if (!y || !m || !d) return isoOrDate;
  return `${d}/${m}/${y}`;
}

export function formatVnTime(iso: string): string {
  const d = new Date(iso);
  const vn = new Date(d.getTime() + 7 * 3600_000);
  const hh = String(vn.getUTCHours()).padStart(2, '0');
  const mm = String(vn.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function todayVn(): string {
  const vn = new Date(Date.now() + 7 * 3600_000);
  return vn.toISOString().slice(0, 10);
}

export const EMPLOYMENT_TYPE_LABELS: Record<string, string> = {
  full_time: 'Toàn thời gian',
  part_time: 'Bán thời gian',
  intern: 'Thực tập',
  seasonal: 'Thời vụ',
};

export const JOB_STATUS_LABELS: Record<string, string> = {
  draft: 'Nháp',
  open: 'Đang tuyển',
  paused: 'Tạm dừng',
  closed: 'Đã đóng',
};

export const SOURCE_LABELS: Record<string, string> = {
  careers_page: 'Trang tuyển dụng',
  facebook: 'Facebook',
  topcv: 'TopCV',
  vietnamworks: 'VietnamWorks',
  linkedin: 'LinkedIn',
  referral: 'Giới thiệu',
  other: 'Khác',
};

export const CONTRACT_TYPE_LABELS: Record<string, string> = {
  probation: 'Thử việc',
  fixed_term: 'Có thời hạn',
  indefinite: 'Không xác định thời hạn',
  part_time: 'Bán thời gian',
  intern: 'Thực tập',
};

export const EMPLOYEE_STATUS_LABELS: Record<string, string> = {
  active: 'Đang làm',
  probation: 'Thử việc',
  left: 'Đã nghỉ',
};

export const INTERVIEW_FORMAT_LABELS: Record<string, string> = {
  in_person: 'Trực tiếp',
  video: 'Trực tuyến',
  phone: 'Điện thoại',
};

export const RECOMMENDATION_LABELS: Record<string, string> = {
  pass: 'Đạt',
  hold: 'Cân nhắc',
  fail: 'Không đạt',
};

export const REJECT_REASONS = [
  'Chưa đủ kinh nghiệm',
  'Không đạt phỏng vấn',
  'Mức lương không phù hợp',
  'Ứng viên rút hồ sơ',
  'Không liên lạc được',
  'Khác',
] as const;

export function renderEmailVariables(
  template: string,
  vars: Record<string, string | undefined>,
): { text: string; missing: string[] } {
  const missing: string[] = [];
  const known = [
    'ten_ung_vien',
    'vi_tri',
    'ten_cong_ty',
    'thoi_gian_phong_van',
    'hinh_thuc_phong_van',
    'dia_diem_phong_van',
    'nguoi_gui',
  ];
  const text = template.replace(/\{([a-z0-9_]+)\}/g, (full, key: string) => {
    if (!known.includes(key)) return full;
    const val = vars[key];
    if (!val) {
      if (!missing.includes(`{${key}}`)) missing.push(`{${key}}`);
      return '';
    }
    return val;
  });
  return { text, missing };
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
