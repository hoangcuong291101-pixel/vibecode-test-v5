import type { ReactNode } from 'react';
import { cn } from '../lib/utils';

type ErrorTextProps = {
  children: ReactNode;
  id?: string;
  testId?: string;
  // "field" is the small text under an input; "block" is a standalone message.
  variant?: 'field' | 'block';
};

export default function ErrorText({ children, id, testId, variant = 'block' }: ErrorTextProps) {
  return (
    <p id={id} data-test={testId} role="alert" className={cn('mt-1 text-sm text-destructive', variant === 'block' && 'mt-2')}>
      {children}
    </p>
  );
}
