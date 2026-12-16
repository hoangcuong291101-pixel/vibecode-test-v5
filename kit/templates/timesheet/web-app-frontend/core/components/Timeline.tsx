// Three milestones of a period (Ghi công → Chốt công, tính lương → Chốt lương), as in the sketch.
import { Check } from 'lucide-react';
import { vnShort } from 'backend/contract';

type Times = { start: string; end: string; attClose: string; payClose: string };
export default function Timeline({ times: t, today }: { times: Times; today: string }) {
  const steps: [string, string, boolean, boolean][] = [
    ['Ghi công', vnShort(t.start) + ' – ' + vnShort(t.end), today > t.end, today >= t.start && today <= t.end],
    ['Chốt công, tính lương', vnShort(t.attClose), today >= t.attClose, today > t.end && today < t.attClose],
    ['Chốt lương', vnShort(t.payClose), today >= t.payClose, today >= t.attClose && today < t.payClose],
  ];
  return <ol className="tl" aria-label="Mốc của kỳ">
    {steps.map(([label, date, done, current]) => <li key={label} className={'tl-step' + (done ? ' done' : current ? ' current' : '')}>
      <i>{done && <Check className="ico"/>}</i><span><b>{label}</b><small>{date}</small></span>
    </li>)}
  </ol>;
}
