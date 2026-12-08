// Module #9 AI Seller Assistant — chooses one product photo and checks it before anything is sent.
import { Component, input, output, signal } from '@angular/core';
import { FormFieldComponent } from '@shared/ui';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'app-photo-field',
  imports: [FormFieldComponent],
  template: `
    <app-form-field label="Product photo" [required]="required()" hint="One clear picture of the product (JPG or PNG, up to 10 MB).">
      <input type="file" accept="image/*" [disabled]="isBusy()" (change)="onFileChange($event)" />
    </app-form-field>
    @if (error()) { <p class="problem" role="alert">{{ error() }}</p> }
  `,
  styles: `.problem { color: var(--c-danger); }`,
})
export class PhotoFieldComponent {
  readonly required = input(true);
  readonly isBusy = input(false);
  /** The valid photo, or null when nothing is chosen or the choice has a problem. */
  readonly photoChosen = output<File | null>();

  readonly error = signal('');

  onFileChange(changeEvent: Event): void {
    const file = (changeEvent.target as HTMLInputElement).files?.[0] ?? null;
    const problem = this.problemOf(file);
    this.error.set(problem);
    this.photoChosen.emit(problem ? null : file);
  }

  private problemOf(file: File | null): string {
    if (file && !file.type.startsWith('image/')) return 'Please choose a picture file.';
    if (file && file.size > MAX_PHOTO_BYTES) return 'This picture is too big. Choose one under 10 MB.';
    return '';
  }
}
