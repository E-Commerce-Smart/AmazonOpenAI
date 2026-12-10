// Module #14   |   Owner: Alaa   |   URL: /ai/customer-support
// The support chat itself is a floating bubble (CustomerSupportChatComponent). This page just shows it, already open.
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PageHeaderComponent } from '@shared/ui';
import { CustomerSupportChatComponent } from './customer-support-chat.component';

@Component({
  selector: 'app-customer-support-page',
  imports: [RouterLink, PageHeaderComponent, CustomerSupportChatComponent],
  template: `
    <section class="page">
      <app-page-header title="AI customer support" subtitle="Quick answers about your orders, rentals and bookings." />
      <p class="muted">
        Use the chat window at the bottom of the screen. You can close it with the × button and open it again with the round bubble.
      </p>
      <p><a routerLink="/contact">Talk to a human</a></p>
    </section>
    <app-customer-support-chat [startOpen]="true" />
  `,
  styles: `
    .page { max-width: 50rem; margin: var(--space-4) auto; padding-inline: var(--space-3); }
    .muted { color: var(--c-muted); }
  `,
})
export class CustomerSupportPage {}
