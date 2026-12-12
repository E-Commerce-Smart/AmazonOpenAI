import { Component, effect, ElementRef, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-seller-success-dialog',
  template: `
    <dialog #dialog class="seller-success-dialog" aria-label="Success"
      (click)="$event.target === dialog && dialog.close()" (close)="dismissed.emit()">
      <div class="seller-success-panel">
        <span class="seller-success-icon" aria-hidden="true">✓</span>
        <p role="status">{{ message() }}</p>
        <button type="button" autofocus (click)="dialog.close()">OK</button>
      </div>
    </dialog>
  `,
  styleUrls: ['./seller-success-dialog.scss'],
})
export class SellerSuccessDialogComponent {
  readonly message = input<string | null>(null);
  readonly dismissed = output<void>();
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const message = this.message();
      const dialog = this.dialog()?.nativeElement;
      if (message && dialog && !dialog.open) dialog.showModal();
    });
  }
}
