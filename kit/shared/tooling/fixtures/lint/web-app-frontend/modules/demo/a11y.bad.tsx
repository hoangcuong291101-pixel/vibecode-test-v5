import { Plus } from 'lucide-react';
import { Button, Toggle } from '../../core/components/ui/button';

export function BadA11y() {
  return (
    <div>
      <img src="/a.png" />
      <div onClick={() => undefined}>Click</div>
      <Button data-test="b1" size="icon"><Plus /></Button>
      <Toggle data-test="t1"><Plus /></Toggle>
    </div>
  );
}
