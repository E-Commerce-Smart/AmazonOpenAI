// OWNER: Wadea (wadea) — shared UI kit. THE component that gives every page its loading / empty / error states.
//
//   <app-data-state [loading]="loading()" [error]="error()" [empty]="items().length === 0"
//                   emptyTitle="No products found" (retry)="load()">
//     ...your normal content, shown only when there is data...
//   </app-data-state>
//
// Priority: loading first, then error, then empty, otherwise your content.
import { Component, input, output } from '@angular/core';
import { EmptyStateComponent } from './empty-state.component';
import { ErrorStateComponent } from './error-state.component';
import { LoadingSkeletonComponent } from './loading-skeleton.component';

@Component({
  selector: 'app-data-state',
  imports: [LoadingSkeletonComponent, ErrorStateComponent, EmptyStateComponent],
  template: `
    @if (loading()) {
      <app-loading-skeleton [lines]="lines()" />
    } @else if (error()) {
      <app-error-state [message]="error() ?? ''" (retry)="retry.emit()" />
    } @else if (empty()) {
      <app-empty-state [title]="emptyTitle()" [message]="emptyMessage()"><ng-content select="[empty-action]" /></app-empty-state>
    } @else {
      <div class="content"><ng-content /></div>
    }
  `,
  // the real content fades in when the loading skeleton goes away
  styles: `
    .content { animation: fade-in var(--speed) var(--ease) backwards; }
    @keyframes fade-in { from { opacity: 0; transform: translateY(6px); } }
  `,
})
export class DataStateComponent {
  readonly loading = input(false);
  /** Put the error text here (empty string / null = no error). */
  readonly error = input<string | null>('');
  readonly empty = input(false);
  readonly emptyTitle = input('Nothing found');
  readonly emptyMessage = input('');
  readonly lines = input(4);
  readonly retry = output<void>();
}
