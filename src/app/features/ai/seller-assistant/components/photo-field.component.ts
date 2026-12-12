// Module #9 AI Seller Assistant — chooses one product photo and checks it before anything is sent.
import { Component, input, output, signal } from '@angular/core';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'app-photo-field',
  template: `
    <div class="field">
      <span class="label">Product photo @if (required()) { <span aria-hidden="true">*</span> }</span>
      <label class="drop" [class.busy]="isBusy()">
        <input type="file" accept="image/*" [disabled]="isBusy()" aria-label="Product photo" (change)="onFileChange($event)" />
        <svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2-2h2l1-1.5h6L16 5h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zm8 2.5A3.5 3.5 0 1 0 12 16.5 3.5 3.5 0 0 0 12 9.5z" fill="currentColor" /></svg>
        <strong>Click to choose a photo</strong>
        <span class="hint">One clear picture of the product (JPG or PNG, up to 10 MB).</span>
      </label>
    </div>
    @if (error()) { <p class="problem" role="alert">{{ error() }}</p> }
    @if (fileName()) {
      <ul class="names"><li>{{ fileName() }}</li></ul>
    }
  `,
  styles: `
    .field { display: grid; gap: var(--space-2); }
    .label { font-weight: 600; color: var(--c-heading); }
    .drop {
      position: relative; display: grid; justify-items: center; gap: var(--space-1); padding: var(--space-4) var(--space-3); text-align: center;
      border: 2px dashed var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface-2); color: var(--c-accent); cursor: pointer;
      transition: border-color var(--speed) var(--ease), background var(--speed) var(--ease);
    }
    .drop:hover, .drop:focus-within { border-color: var(--c-accent); background: var(--c-accent-tint); }
    .drop.busy { opacity: .6; cursor: not-allowed; }
    .drop strong { color: var(--c-heading); font-size: var(--fs-lg); }
    .hint { color: var(--c-muted); font-size: var(--fs-md); }
    /* The real input stays in the page for keyboards and screen readers, but the dashed box is what people see. */
    input { position: absolute; inline-size: 1px; block-size: 1px; opacity: 0; overflow: hidden; }
    .problem { color: var(--c-danger); margin: var(--space-2) 0 0; }
    .names { display: flex; flex-wrap: wrap; gap: var(--space-2); margin: var(--space-2) 0 0; padding: 0; list-style: none; }
    .names li { padding: .25rem .8rem; border-radius: var(--radius-pill); background: var(--c-accent-soft); color: var(--c-accent); font-size: var(--fs-sm); font-weight: 600; }
  `,
})
export class PhotoFieldComponent {
  readonly required = input(true);
  readonly isBusy = input(false);
  /** The valid photo, or null when nothing is chosen or the choice has a problem. */
  readonly photoChosen = output<File | null>();

  readonly error = signal('');
  readonly fileName = signal('');

  onFileChange(changeEvent: Event): void {
    const file = (changeEvent.target as HTMLInputElement).files?.[0] ?? null;
    const problem = this.problemOf(file);
    this.error.set(problem);
    this.fileName.set(problem || !file ? '' : file.name);
    this.photoChosen.emit(problem ? null : file);
  }

  private problemOf(file: File | null): string {
    if (file && !file.type.startsWith('image/')) return 'Please choose a picture file.';
    if (file && file.size > MAX_PHOTO_BYTES) return 'This picture is too big. Choose one under 10 MB.';
    return '';
  }
}
