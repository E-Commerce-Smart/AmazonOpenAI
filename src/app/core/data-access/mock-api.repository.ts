// OWNER: Wadea (wadea) — basic CRUD for one MockAPI collection. Every generated repository extends this.
//
// How to use a repository in a component:
//   private products = inject(ProductsRepository);
//   this.products.list({ status: 'published' }).subscribe((rows) => (this.items = rows));
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, Observable, of, throwError } from 'rxjs';
import { environment } from '@env/environment';

export abstract class MockApiRepository<T extends { id: string; createdAt: string; updatedAt: string }> {
  /** The MockAPI resource name, e.g. 'products'. Set by each generated repository. */
  protected abstract readonly collection: string;
  private readonly http = inject(HttpClient);

  private url(id?: string): string {
    return `${environment.mockApiUrl}/${this.collection}${id ? '/' + id : ''}`;
  }

  /**
   * Get many rows. Params become the query string:
   *   list({ companyId: '3', sortBy: 'createdAt', order: 'desc', page: 1, limit: 20, search: 'chair' })
   * MockAPI answers 404 when nothing matches, so we return an empty list instead.
   */
  list(params: Record<string, string | number | boolean> = {}): Observable<T[]> {
    return this.http.get<T[]>(this.url(), { params }).pipe(
      catchError((error) => (error.status === 404 ? of([] as T[]) : throwError(() => error))),
    );
  }

  get(id: string): Observable<T> {
    return this.http.get<T>(this.url(id));
  }

  create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>): Observable<T> {
    const now = new Date().toISOString();
    return this.http.post<T>(this.url(), { ...data, createdAt: now, updatedAt: now });
  }

  update(id: string, changes: Partial<T>): Observable<T> {
    return this.http.put<T>(this.url(id), { ...changes, updatedAt: new Date().toISOString() });
  }

  delete(id: string): Observable<unknown> {
    return this.http.delete(this.url(id));
  }
}
