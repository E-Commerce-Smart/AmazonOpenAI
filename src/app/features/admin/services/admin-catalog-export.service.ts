import { Injectable, Injector, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ServicesRepository } from '@data/repositories/services.repository';
import { VenuesRepository } from '@data/repositories/venues.repository';
import { CateringRepository } from '@data/repositories/catering.repository';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { UsersRepository } from '@data/repositories/users.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { CommentsRepository } from '@data/repositories/comments.repository';
import { PaymentsRepository } from '@data/repositories/payments.repository';
import { downloadCsv, type CsvValue } from '@shared/utils/export-csv';

export type CatalogReport = 'products' | 'services' | 'venues' | 'catering' | 'categories' | 'users' | 'feedback' | 'payments';

@Injectable({ providedIn: 'root' })
export class AdminCatalogExportService {
  private readonly injector = inject(Injector);
  async export(kind: CatalogReport, companyIds?: string[]): Promise<void> {
    downloadCsv(kind + '-report.csv', await this.rows(kind, companyIds));
  }
  async rows(kind: CatalogReport, companyIds?: string[]): Promise<CsvValue[][]> {
    const allowed = (id: string) => companyIds === undefined || companyIds.includes(id);
    let rows: CsvValue[][];
    if (kind === 'products') {
      const items = await firstValueFrom(this.injector.get(ProductsRepository).list().pipe(timeout(20000)));
      rows = [['Product', 'Company', 'Category', 'Status', 'Sale price', 'Daily rent', 'Currency'], ...items.filter(item => allowed(item.companyId)).map(item => [item.name, item.company?.name || item.companyId, item.categoryId, item.status, item.salePrice, item.rentPriceDaily, item.currency])];
    } else if (kind === 'services' || kind === 'venues' || kind === 'catering') {
      const items = kind === 'services' ? await firstValueFrom(this.injector.get(ServicesRepository).list().pipe(timeout(20000))) : kind === 'venues' ? await firstValueFrom(this.injector.get(VenuesRepository).list().pipe(timeout(20000))) : await firstValueFrom(this.injector.get(CateringRepository).list().pipe(timeout(20000)));
      rows = [['Listing', 'Company', 'Category', 'Status', 'Created'], ...items.filter(item => allowed(item.companyId)).map(item => [item.name, item.company?.name || item.companyId, 'categoryId' in item ? item.categoryId : '', item.status, item.createdAt])];
    } else if (kind === 'categories') {
      const items = await firstValueFrom(this.injector.get(CategoriesRepository).list().pipe(timeout(20000)));
      rows = [['Category', 'Arabic name', 'Type', 'Sort order', 'Status'], ...items.map(item => [item.name, item.nameAr, item.type, item.sortOrder, item.isActive ? 'Active' : 'Inactive'])];
    } else if (kind === 'users') {
      const items = await firstValueFrom(this.injector.get(UsersRepository).list().pipe(timeout(20000)));
      rows = [['Name', 'Role', 'Status', 'Created'], ...items.map(item => [item.displayName, item.role, item.status, item.createdAt])];
    } else if (kind === 'feedback') {
      const [reviews, comments] = await Promise.all([firstValueFrom(this.injector.get(ReviewsRepository).list().pipe(timeout(20000))), firstValueFrom(this.injector.get(CommentsRepository).list().pipe(timeout(20000)))]);
      rows = [['Type', 'Author', 'About', 'Text', 'Rating', 'Status', 'Created'], ...reviews.map(item => ['Review', item.user?.displayName, item.targetType, item.body, item.rating, item.status, item.createdAt]), ...comments.map(item => ['Comment', item.user?.displayName, item.targetType, item.body, '', item.status, item.createdAt])];
    } else {
      const items = await firstValueFrom(this.injector.get(PaymentsRepository).list().pipe(timeout(20000)));
      rows = [['Reference', 'Status', 'Amount', 'Currency', 'Created'], ...items.map(item => [item.reference, item.status, item.amount, item.currency, item.createdAt])];
    }
    return rows;
  }
}
