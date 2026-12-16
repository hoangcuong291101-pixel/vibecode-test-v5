export function StockBadge({ stockQty, threshold }: { stockQty: number; threshold: number }) {
  if (stockQty <= 0) {
    return (
      <span className="inline-flex items-center rounded-md bg-[var(--color-danger-soft)] px-2 py-0.5 text-[13px] font-medium text-danger">
        Hết hàng
      </span>
    );
  }
  if (threshold > 0 && stockQty <= threshold) {
    return (
      <span className="inline-flex items-center rounded-md bg-[var(--color-warning-soft)] px-2 py-0.5 text-[13px] font-medium text-[var(--color-warning)]">
        Sắp hết
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md bg-[var(--color-success-soft)] px-2 py-0.5 text-[13px] font-medium text-success">
      Đủ hàng
    </span>
  );
}

export function StatusPill({
  tone,
  children,
}: {
  tone: 'success' | 'warning' | 'danger' | 'primary' | 'muted';
  children: string;
}) {
  const cls =
    tone === 'success'
      ? 'bg-[var(--color-success-soft)] text-success'
      : tone === 'warning'
        ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
        : tone === 'danger'
          ? 'bg-[var(--color-danger-soft)] text-danger'
          : tone === 'primary'
            ? 'bg-[var(--color-primary-soft)] text-primary'
            : 'bg-secondary text-muted-foreground';
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[13px] font-medium ${cls}`}>
      {children}
    </span>
  );
}
