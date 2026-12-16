import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './ui/button';

type PaginationProps = {
  // 1-based current page.
  page: number;
  testPrefix?: string;
  pageCount: number;
  onPageChange: (page: number) => void;
};

// "Trước", "Trang x / y", "Sau". Hidden when there is only one page.
export default function Pagination({ page, pageCount, onPageChange, testPrefix }: PaginationProps) {
  if (pageCount <= 1) return null;
  return (
    <nav data-test={testPrefix && `${testPrefix}-pagination`} aria-label="Phân trang" className="mt-4 flex items-center justify-center gap-4">
      <Button data-test={testPrefix && `${testPrefix}-previous`} variant="outline" aria-label="Trang trước" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft />
        Trước
      </Button>
      <span className="text-sm text-muted-foreground" aria-live="polite">
        Trang {page} / {pageCount}
      </span>
      <Button data-test={testPrefix && `${testPrefix}-next`} variant="outline" aria-label="Trang sau" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>
        Sau
        <ChevronRight />
      </Button>
    </nav>
  );
}
