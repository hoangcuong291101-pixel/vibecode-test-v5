export async function downloadTransactionsCsvFile(url: string): Promise<number> {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) {
    let msg = 'Không xuất được tệp CSV.';
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) msg = data.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  const rowCount = Number(res.headers.get('X-Export-Row-Count') ?? '0');
  const cd = res.headers.get('Content-Disposition') ?? '';
  const match = cd.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? 'giao-dich.csv';

  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
  return rowCount;
}
