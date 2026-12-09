// Module #11 AI Equipment Condition Checker — chooses 1 to 4 photos of the item and checks them before anything is sent.
import { Component, input, output, signal } from '@angular/core';
import { FormFieldComponent } from '@shared/ui';
import { MAX_PHOTOS } from '../condition-checker.logic';

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

@Component({
  selector: 'app-photo-uploader',
  imports: [FormFieldComponent],
  template: `
    <app-form-field label="Photos of the item" [required]="true" hint="Choose 1 to {{ maxPhotos }} clear pictures (JPG or PNG, up to 10 MB each).">
      <input type="file" accept="image/*" multiple [disabled]="isBusy()" (change)="onFilesChange($event)" />
    </app-form-field>
    @if (error()) { <p class="problem" role="alert">{{ error() }}</p> }
    @if (names().length > 0) {
      <ul class="names">@for (name of names(); track name) { <li>{{ name }}</li> }</ul>
    }
  `,
  styles: `
    .problem { color: var(--c-danger); }
    .names { margin: 0 0 var(--space-3); padding-inline-start: var(--space-3); color: var(--c-muted); font-size: 0.9rem; }
  `,
})
export class PhotoUploaderComponent {
  readonly isBusy = input(false);
  /** The valid photos, or an empty list when the choice has a problem. */
  readonly photosChosen = output<File[]>();

  readonly maxPhotos = MAX_PHOTOS;
  readonly error = signal('');
  readonly names = signal<string[]>([]);

  onFilesChange(changeEvent: Event): void {
    const files = Array.from((changeEvent.target as HTMLInputElement).files ?? []);
    const problem = this.problemOf(files);
    this.error.set(problem);
    this.names.set(problem ? [] : files.map((file) => file.name));
    this.photosChosen.emit(problem ? [] : files);
  }

  private problemOf(files: File[]): string {
    if (files.length > MAX_PHOTOS) return `Please choose at most ${MAX_PHOTOS} photos.`;
    if (files.some((file) => !file.type.startsWith('image/'))) return 'Please choose picture files only.';
    if (files.some((file) => file.size > MAX_PHOTO_BYTES)) return 'One of the pictures is too big. Choose pictures under 10 MB.';
    return '';
  }
}
