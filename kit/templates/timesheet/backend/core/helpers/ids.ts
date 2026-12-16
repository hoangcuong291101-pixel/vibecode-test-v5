// Path ids: a positive whole number, otherwise "not found" (never a 400 that hints at the format).
export const pathId = (raw: string | undefined): number => (raw && /^[1-9]\d{0,15}$/.test(raw) ? Number(raw) : 0);
