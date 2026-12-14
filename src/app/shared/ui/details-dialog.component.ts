// Shared UI kit. A popup that shows the details of one row, on top of the page.
//
//   @if (selectedUser(); as user) {
//     <app-details-dialog [title]="user.displayName" (closed)="selectedUser.set(null)">
//       <dl>...</dl>
//     </app-details-dialog>
//   }
import { Component, ElementRef, HostListener, effect, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-details-dialog',
  template: `
    <div class="backdrop" (click)="closed.emit()">
      <div class="dialog" role="dialog" aria-modal="true" [attr.aria-label]="title()" (click)="$event.stopPropagation()">
        <h2>{{ title() }}</h2>
        <ng-content />
        <div class="buttons">
          <button #closeButton type="button" class="close" (click)="closed.emit()">Close</button>
        </div>
      </div>
    </div>
  `,
  styles: `
    .backdrop { position: fixed; inset: 0; display: grid; place-items: center; background: rgb(0 0 0 / .45); backdrop-filter: blur(2px); z-index: 1000; animation: fade var(--speed) var(--ease) backwards; }
    .dialog { box-sizing: border-box; inline-size: min(34rem, 92vw); max-block-size: 85vh; overflow-y: auto; overflow-wrap: anywhere; padding: var(--space-4); border-radius: var(--radius); background: var(--c-surface); color: var(--c-text); box-shadow: var(--shadow); animation: dialog-pop 240ms var(--ease) backwards; }
    @keyframes fade { from { opacity: 0; } }
    @keyframes dialog-pop { from { opacity: 0; transform: translateY(12px) scale(.95); } }
    h2 { margin: 0 0 var(--space-3); font-size: 1.35rem; }
    .buttons { display: flex; justify-content: flex-end; margin-block-start: var(--space-3); }
    .close { background: transparent; color: var(--c-accent); border: 1.5px solid var(--c-accent); border-radius: 999px; font-weight: 600; padding: .45rem 1.1rem; cursor: pointer; }
  `,
})
export class DetailsDialogComponent {
  readonly title = input.required<string>();
  readonly closed = output<void>();

  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  constructor() {
    // Move the keyboard focus into the popup when it opens.
    effect(() => this.closeButton()?.nativeElement.focus());
  }

  /** Escape closes the popup. */
  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closed.emit();
  }
}
