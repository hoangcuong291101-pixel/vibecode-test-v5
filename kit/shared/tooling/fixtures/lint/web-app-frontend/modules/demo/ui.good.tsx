// Good: clean React component following all kit rules.
import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { DemoSchema } from 'backend/contract';
import { Button } from '../../core/components/ui/button';

export function GoodPanel({ initial }: { initial: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    void DemoSchema.safeParse({ id: initial });
  }, [initial]);

  return (
    <div data-mode="light" className="bg-surface text-foreground text-muted-foreground duration-[var(--motion-duration)]">
      <img src="/a.png" alt="Minh hoa" />
      <Button data-test="add-btn" size="icon" aria-label="Thêm mục" onClick={() => setCount(count + 1)}>
        <Plus />
      </Button>
      <a data-test="home-link" href="/home">Trang chủ</a>
      <input data-test="title-input" aria-label="Tiêu đề" />
    </div>
  );
}
