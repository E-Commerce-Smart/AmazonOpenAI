import { reportWorkbook } from './report-xlsx';

function entries(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset); const decoder = new TextDecoder(); const files = new Map<string, string>(); let offset = 0;
  while (view.getUint32(offset, true) === 0x04034b50) {
    const length = view.getUint32(offset + 18, true), nameLength = view.getUint16(offset + 26, true), extra = view.getUint16(offset + 28, true);
    const name = decoder.decode(bytes.slice(offset + 30, offset + 30 + nameLength)); const start = offset + 30 + nameLength + extra;
    files.set(name, decoder.decode(bytes.slice(start, start + length))); offset = start + length;
  }
  return files;
}
describe('Report Excel workbook', () => {
  it('writes a real OOXML package with typed amounts, literal formula-like text, valid XML and filters', () => {
    const bytes = reportWorkbook([{ name: 'Summary', headerRow: 2, rows: [['Company report'], ['Name', 'Amount'], ['=HYPERLINK("x")', 123.456], ['شركة & <name>\u0001', null]] }]);
    const files = entries(bytes);
    expect(files.get('xl/styles.xml')).not.toMatch(/rgb=|patternType="solid"|sz val="16"/);
    expect(files.has('[Content_Types].xml')).toBe(true); expect(files.has('xl/styles.xml')).toBe(true);
    const xml = files.get('xl/worksheets/sheet1.xml')!;
    expect(xml).toContain('<v>123.456</v>'); expect(xml).not.toContain('<f>'); expect(xml).toContain('t="inlineStr"');
    expect(xml).toContain('شركة &amp; &lt;name&gt;'); expect(xml).not.toContain('\u0001'); expect(xml).toContain('ref="A2:B4"');
    for (const content of files.values()) expect(new DOMParser().parseFromString(content, 'application/xml').querySelector('parsererror')).toBeNull();
    const end = new DataView(bytes.buffer); expect(end.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
  });
  it('rejects invalid/duplicate worksheet names instead of downloading corrupt workbooks', () => {
    expect(() => reportWorkbook([])).toThrow(); expect(() => reportWorkbook([{ name: 'Bad/name', rows: [] }])).toThrow();
    expect(() => reportWorkbook([{ name: 'Same', rows: [] }, { name: 'Same', rows: [] }])).toThrow();
  });
});
