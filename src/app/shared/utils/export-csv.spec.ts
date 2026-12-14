import { csvContent } from './export-csv';
describe('CSV exports', () => {
  it('escapes separators and quotes, preserves Arabic and blocks spreadsheet formulas', () => {
    const content = csvContent([['Name', 'Value'], ['شركة, "A"', '=SUM(A1)'], ['Safe', '  +1'], ['Zero', 0]]);
    expect(content.startsWith('\uFEFF')).toBe(true);
    expect(content).toContain('"شركة, ""A"""');
    expect(content).toContain('"\'=SUM(A1)"');
    expect(content).toContain('"\'  +1"');
    expect(content).toContain('"0"');
  });
});
