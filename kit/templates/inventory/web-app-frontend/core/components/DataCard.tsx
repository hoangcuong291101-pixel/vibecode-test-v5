import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Input } from './ui/input';
import Pagination from './Pagination';

type DataCardProps = {
  title?: string;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  searchTestId?: string;
  toolbar?: ReactNode;
  children: ReactNode;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
  footer?: ReactNode;
};

export default function DataCard({
  title,
  search,
  onSearchChange,
  searchPlaceholder = 'Tìm kiếm…',
  searchTestId,
  toolbar,
  children,
  page,
  pageSize = 20,
  total,
  onPageChange,
  footer,
}: DataCardProps) {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-card shadow-[var(--shadow-card)]">
      {(title || onSearchChange || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3">
          <div className="flex flex-wrap items-center gap-3">
            {title && <h2 className="text-lg font-semibold text-foreground">{title}</h2>}
            {toolbar}
          </div>
          {onSearchChange && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                data-test={searchTestId}
                value={search ?? ''}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="rounded-full pl-9"
              />
            </div>
          )}
        </div>
      )}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- scrollable region must be keyboard focusable (axe scrollable-region-focusable) */}
      <div tabIndex={0} className="overflow-x-auto px-5 pb-4">{children}</div>
      {(footer || (page !== undefined && total !== undefined && onPageChange)) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3">
          <div>{footer}</div>
          {page !== undefined && total !== undefined && onPageChange && total > pageSize && (
            <Pagination page={page} pageCount={Math.ceil(total / pageSize)} onPageChange={onPageChange} />
          )}
        </div>
      )}
    </div>
  );
}
