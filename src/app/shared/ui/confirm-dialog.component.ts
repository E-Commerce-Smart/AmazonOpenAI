// OWNER: Wadea (wadea) — shared UI kit. "Are you sure?" box for every delete / cancel (the rules require a confirm step).
//
//   <app-confirm-dialog [open]="askDelete()" title="Delete this event?" message="This cannot be undone."
//                       confirmLabel="Delete" [danger]="true" (confirmed)="remove()" (cancelled)="askDelete.set(false)" />
import { Component, HostListener, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  template: `
    @if (open()) {
      <div class="backdrop" (click)="cancelled.emit()">
        <div class="dialog" role="alertdialog" aria-modal="true" [attr.aria-label]="title()" (click)="$event.stopPropagation()">
          <h2>{{ title() }}</h2>
          @if (message()) { <p>{{ message() }}</p> }
          <div class="buttons">
            <button type="button" (click)="cancelled.emit()">{{ cancelLabel() }}</button>
            <button type="button" class="ok" [class.danger]="danger()" (click)="confirmed.emit()">{{ confirmLabel() }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .backdrop { position: fixed; inset: 0; display: grid; place-items: center; background: rgb(0 0 0 / .45); backdrop-filter: blur(2px); z-index: 1000; animation: fade var(--speed) var(--ease) backwards; }
    .dialog { inline-size: min(26rem, 92vw); padding: var(--space-4); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); box-shadow: var(--shadow); animation: dialog-pop 240ms var(--ease) backwards; }
    @keyframes fade { from { opacity: 0; } }
    @keyframes dialog-pop { from { opacity: 0; transform: translateY(12px) scale(.95); } }
    h2 { margin: 0 0 var(--space-2); font-size: var(--fs-lg); }
    p { margin: 0 0 var(--space-3); color: var(--c-muted); }
    .buttons { display: flex; justify-content: flex-end; gap: var(--space-2); }
    .ok { background: var(--c-accent); color: var(--c-on-accent); border: 0; padding: .45rem .9rem; border-radius: var(--radius); cursor: pointer; }
    .ok.danger { background: var(--c-danger); }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input('Are you sure?');
  readonly message = input('');
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');
  readonly danger = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  /** Escape closes the box. */
  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.open()) this.cancelled.emit();
  }
}
