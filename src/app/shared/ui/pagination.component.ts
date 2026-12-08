// OWNER: Wadea (wadea) — shared UI kit. Page buttons for any list.
//
//   page = signal(1);
//   <app-pagination [total]="items().length" [pageSize]="12" [(page)]="page" />
//   visible = computed(() => pageSlice(items(), page(), 12));
import { Component, computed, input, model } from '@angular/core';

/** The items of one page (page numbers start at 1). */
export function pageSlice<T>(items: readonly T[], page: number, pageSize: number): T[] {
  const start = (Math.max(1, page) - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

/** How many pages are needed (at least 1). */
export function totalPages(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
}

@Component({
  selector: 'app-pagination',
  template: `
    @if (pages() > 1) {
      <nav class="nav" aria-label="Pagination">
        <button type="button" [disabled]="page() <= 1" (click)="go(page() - 1)">Previous</button>
        <span>Page {{ page() }} of {{ pages() }}</span>
        <button type="button" [disabled]="page() >= pages()" (click)="go(page() + 1)">Next</button>
      </nav>
    }
  `,
  styles: `.nav { display: flex; justify-content: center; align-items: center; gap: var(--space-3); margin-block: var(--space-3); }`,
})
export class PaginationComponent {
  readonly total = input.required<number>();
  readonly pageSize = input(12);
  /** Two-way: [(page)]="page" */
  readonly page = model(1);
  protected readonly pages = computed(() => totalPages(this.total(), this.pageSize()));

  protected go(target: number): void {
    this.page.set(Math.min(this.pages(), Math.max(1, target)));
  }
}
