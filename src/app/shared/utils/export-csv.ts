export type CsvValue = string | number | boolean | null | undefined;
export function csvCell(value: CsvValue): string {
  const text = String(value ?? '');
  const safe = /^[\s]*[=+@-]|^[\t\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function csvContent(rows: CsvValue[][]): string {
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
export function downloadCsv(filename: string, rows: CsvValue[][]): void {
  const url = URL.createObjectURL(new Blob([csvContent(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
