import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getMode, setMode } from '../theme-mode';
import type { Mode } from '../theme-mode';
import { Button } from './ui/button';

// Light/dark switch. The logic lives in theme-mode.ts.
export default function ModeToggle({ testId }: { testId?: string }) {
  const [mode, setCurrent] = useState<Mode>(getMode);
  const next: Mode = mode === 'dark' ? 'light' : 'dark';
  const label = mode === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';

  return (
    <Button
      data-test={testId}
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={() => {
        setMode(next);
        setCurrent(next);
      }}
    >
      {mode === 'dark' ? <Sun /> : <Moon />}
    </Button>
  );
}
