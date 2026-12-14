import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProductsRepository } from '@data/repositories/products.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { AdminCatalogExportService } from './admin-catalog-export.service';

const files: Blob[] = [];
function captureDownloads(): void {
  vi.restoreAllMocks(); files.length = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => { files.push(blob as Blob); return 'blob:report'; });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
}
function reportText(index: number): Promise<string> {
  return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsText(files[index]); });
}
describe('AdminCatalogExportService', () => {
  beforeEach(() => { vi.clearAllMocks(); captureDownloads(); });
  it('exports only the chosen companies, including an empty result without exporting everything', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: ProductsRepository, useValue: { list: () => of([{ name: 'Chair', companyId: 'one' }, { name: 'Light', companyId: 'two' }]) } }] });
    const service = TestBed.inject(AdminCatalogExportService);
    await service.export('products', ['one']); expect(await reportText(0)).toContain('Chair'); expect(await reportText(0)).not.toContain('Light');
    await service.export('products', []); expect((await reportText(1)).split('\r\n')).toHaveLength(1);
  });
  it('exports selected user columns without authentication or private biometric fields', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: UsersRepository, useValue: { list: () => of([{ displayName: 'User', role: 'customer', status: 'active', createdAt: '2026-01-01', uid: 'private-uid', biometric: { face: 'private-template' } }]) } }] });
    await TestBed.inject(AdminCatalogExportService).export('users');
    expect(await reportText(0)).not.toContain('private'); expect(await reportText(0)).toContain('User');
  });
  it('does not produce a misleading empty CSV when loading fails', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: ProductsRepository, useValue: { list: () => throwError(() => new Error('offline')) } }] });
    await expect(TestBed.inject(AdminCatalogExportService).export('products')).rejects.toThrow('offline');
    expect(files).toHaveLength(0);
  });
});
