import { useEffect, useState } from 'react';

export function BadHooks({ flag, dep }: { flag: boolean; dep: number }) {
  if (flag) {
    const [x] = useState(0);
    void x;
  }
  useEffect(() => {
    console.error(dep);
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: '<p>hi</p>' }} />;
}
