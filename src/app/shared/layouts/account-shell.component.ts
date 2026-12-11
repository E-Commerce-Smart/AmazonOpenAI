// Puts the customer sidebar next to the page when the person is on one of their own pages. The page (router outlet) is projected
// into the same place in both cases, so moving between customer pages never rebuilds the sidebar.
import { Component, input } from '@angular/core';
import { CustomerSidebarComponent } from './customer-sidebar.component';

@Component({
  selector: 'app-account-shell',
  imports: [CustomerSidebarComponent],
  template: `
    <div class="shell" [class.with-sidebar]="showSidebar()">
      @if (showSidebar()) {
        <app-customer-sidebar class="side" [name]="name()" />
      }
      <div class="content"><ng-content /></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .content { min-inline-size: 0; }
    .shell.with-sidebar { display: grid; grid-template-columns: 16.5rem minmax(0, 1fr); gap: 2rem; align-items: start; inline-size: min(100%, 82rem); margin: var(--space-3, 1rem) auto var(--space-6, 3rem); }
    .side { position: sticky; inset-block-start: 8rem; }
    /* On a phone the account menu of the navbar is used instead. */
    @media (max-width: 56rem) {
      .shell.with-sidebar { display: block; }
      .side { display: none; }
    }
  `,
})
export class AccountShellComponent {
  readonly showSidebar = input(false);
  /** The first name shown in the sidebar. */
  readonly name = input('');
}
