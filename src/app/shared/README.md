# Shared UI kit (`@shared/ui`)

Small standalone components every page can reuse, so all pages look and behave the same. Import from one place:

```ts
import { DataStateComponent, PageHeaderComponent, pageSlice } from '@shared/ui';
```

Add the ones you use to your component's `imports: [...]`. Colours and spacing come from the design tokens (`--c-accent`, `--space-3`…), so they follow light/dark mode and RTL automatically.

| Component | What it is for | Usage |
|---|---|---|
| `app-page-header` | Page title, subtitle and action buttons | `<app-page-header title="My Events" subtitle="All your events"><a routerLink="/events/new">Create</a></app-page-header>` |
| `app-data-state` | **Loading, error and empty states in one tag (use this on every page)** | `<app-data-state [loading]="loading()" [error]="error()" [empty]="items().length === 0" emptyTitle="No events" (retry)="load()">…content…</app-data-state>` |
| `app-loading-skeleton` | Grey placeholder lines | `<app-loading-skeleton [lines]="4" />` |
| `app-empty-state` | "Nothing here yet" box with an optional button inside | `<app-empty-state title="No events"><a routerLink="/events/new">Create</a></app-empty-state>` |
| `app-error-state` | Error box with a "Try again" button | `<app-error-state message="Could not load" (retry)="load()" />` |
| `app-confirm-dialog` | "Are you sure?" before delete / cancel | `<app-confirm-dialog [open]="ask()" title="Delete?" confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="ask.set(false)" />` |
| `app-details-dialog` | a popup with the details of one row | `<app-details-dialog [title]="user.displayName" (closed)="selected.set(null)">...</app-details-dialog>` |
| `app-status-badge` | Coloured status label (green / orange / red / grey) | `<app-status-badge [status]="order.status" />` |
| `app-velora-logo` | The official VELORA logo: monogram + wordmark. `variant` horizontal / stacked / monogram, `tone` dark / light (background), `size` navbar / mobile / footer / sidebar / rail | `<app-velora-logo variant="stacked" tone="dark" size="footer" />` |
| `app-stepper` | Progress steps of a flow (done / current / next). `current` is 1-based; one past the last step = all done | `<app-stepper [steps]="['Cart','Details','Payment','Confirm']" [current]="3" />` |
| `app-rating-stars` | Read-only stars | `<app-rating-stars [value]="4.5" [showNumber]="true" />` |
| `app-pagination` + `pageSlice()` | Page buttons and the items of one page | `<app-pagination [total]="items().length" [pageSize]="12" [(page)]="page" />` then `pageSlice(items(), page(), 12)` |
| `app-data-table` | Simple read-only table (columns + rows) | `<app-data-table [columns]="cols" [rows]="items()" (rowClick)="open($event)" />` |
| `app-form-field` | Label + your input + the validation message | `<app-form-field label="Email" [control]="form.controls.email"><input [formControl]="form.controls.email" /></app-form-field>` |
| `<app-ai-slot>` | Placeholder button for an AI feature (import from `@shared/ai-slot/ai-slot`) | `<app-ai-slot feature="shopping-assistant" label="Ask AI" />` |

## The typical page (loading + error + empty + content)

```ts
@Component({
  selector: 'app-my-events-page',
  imports: [PageHeaderComponent, DataStateComponent, StatusBadgeComponent, PaginationComponent],
  template: `
    <app-page-header title="My Events" />
    <app-data-state [loading]="loading()" [error]="error()" [empty]="events().length === 0" (retry)="load()">
      @for (e of visible(); track e.id) { <p>{{ e.name }} <app-status-badge [status]="e.status" /></p> }
      <app-pagination [total]="events().length" [(page)]="page" />
    </app-data-state>
  `,
})
```

## Rules

- Need something the kit does not have (a chart, a calendar, a card)? Build it **inside your own feature** (`features/<feature>/components/`). Move it here only when three or more features need the same thing.
- Tests are in `src/app/shared/ui/ui.spec.ts`.
- **See every component live:** run `npm start` and open `/ui-kit`. It has switches for dark mode and right-to-left. Check your own pages the same way.
- Colours, shadow and motion speed come from the tokens in `src/styles/_tokens.scss` (`--c-*`, `--shadow`, `--speed`, `--ease`). Dark mode and `prefers-reduced-motion` are already handled there.
- Animations in the kit use `backwards` (never `both`/`forwards`). A finished animation that keeps a `transform` would trap a `position: fixed` dialog inside its parent.
