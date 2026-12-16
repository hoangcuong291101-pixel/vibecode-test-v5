export async function downloadCsvFile(url: string, workspaceId: number, filename: string): Promise<void> {
  const res = await fetch(url, {
    headers: { 'x-workspace-id': String(workspaceId) },
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error('Không xuất được CSV.');
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objectUrl);
}
