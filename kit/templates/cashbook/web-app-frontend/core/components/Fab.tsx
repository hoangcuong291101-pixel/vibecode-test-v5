import { Plus } from 'lucide-react';
import { Button } from './ui/button';

export default function Fab({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      data-test="fab-add-tx"
      aria-label="Thêm giao dịch"
      onClick={onClick}
      className="fixed right-5 bottom-5 z-40 size-14 rounded-full bg-primary text-primary-foreground shadow-card lg:hidden"
    >
      <Plus className="size-6" />
    </Button>
  );
}
