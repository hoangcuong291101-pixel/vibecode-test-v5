// "Xuất CSV" (features/csv-export.md §7): busy while downloading, toast with the file name or the server sentence.
import { useState } from 'react';
import { Download } from 'lucide-react';
import { download } from '../api/download';
import { notify } from './ToastHost';

export default function ExportButton({ scope, path }: { scope: string; path: string }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const file = await download(path);
      const url = URL.createObjectURL(file.blob);
      const link = Object.assign(document.createElement('a'), { href: url, download: file.filename });
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(file.rows ? 'Đã xuất tệp ' + file.filename + '.' : 'Không có dòng nào, tệp chỉ có tiêu đề cột.');
    } catch (error) { notify((error as Error).message, 'error'); }
    setBusy(false);
  };
  return <button type="button" className="btn btn-sm" data-test={scope + '-export-csv'} disabled={busy} aria-busy={busy || undefined} onClick={run}>
    <Download className="ico"/>{busy ? 'Đang xuất…' : 'Xuất CSV'}
  </button>;
}
