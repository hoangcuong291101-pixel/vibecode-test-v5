import type { ReactNode } from 'react';

type EmptyStateProps = {
  title: string;
  testId?: string;
  hint?: string;
  action?: ReactNode;
};

export default function EmptyState({ title, hint, action, testId }: EmptyStateProps) {
  return (
    <div data-test={testId} className="px-4 py-8 text-center text-muted-foreground">
      <p className="mb-1 font-bold text-foreground">{title}</p>
      {hint && <p>{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
