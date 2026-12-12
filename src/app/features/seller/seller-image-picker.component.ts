import { Component, input, OnDestroy, signal } from '@angular/core';
import type { FormControl } from '@angular/forms';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 1024 * 1024;
export const SELLER_IMAGE_SOURCE = /^(?:https:\/\/.+|data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*)$/i;

export function sellerImageFileError(file: Pick<File, 'type' | 'size'>): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'Choose a JPG, PNG, or WebP image.';
  if (file.size === 0 || file.size > MAX_IMAGE_BYTES) return 'Choose a non-empty image up to 1 MB.';
  return null;
}

@Component({
  selector: 'app-seller-image-picker',
  template: `
    <label>
      <span>{{ label() }} @if (required()) { <span aria-hidden="true">*</span> }</span>
      <input type="file" accept="image/jpeg,image/png,image/webp"
        [attr.aria-required]="required()" [disabled]="disabled()" (change)="choose($event)" />
    </label>
    @if (reading()) { <small role="status">Reading image…</small> }
    @if (error()) { <small class="error" role="alert">{{ error() }}</small> }
    @if (control().hasError('required') && control().touched && !reading() && !error()) {
      <small class="error">Choose an image file.</small>
    }
    @if (control().value; as image) {
      <div class="preview">
        <img [src]="image" alt="Selected image preview" />
        @if (removable()) {
          <button type="button" [disabled]="disabled() || reading()" (click)="remove()">Remove image</button>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; margin-block-end: .65rem; }
    label { display: grid; gap: .35rem; }
    input { width: 100%; min-width: 0; box-sizing: border-box; padding: .4rem; border: 1px solid var(--c-border); border-radius: .65rem; }
    input::file-selector-button { margin-inline-end: .5rem; border: 1px solid var(--c-border); border-radius: .45rem; padding: .35rem .55rem; cursor: pointer; }
    small { display: block; margin-block-start: .3rem; }
    .error { color: var(--c-danger); }
    .preview { display: flex; gap: .6rem; align-items: center; margin-block-start: .5rem; }
    img { width: 4rem; height: 4rem; object-fit: cover; border-radius: .5rem; }
  `,
})
export class SellerImagePickerComponent implements OnDestroy {
  readonly label = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly required = input(false);
  readonly removable = input(true);
  readonly disabled = input(false);
  readonly reading = signal(false);
  readonly error = signal('');
  private reader?: FileReader;

  choose(event: Event): void {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    if (!file) return;
    picker.value = '';
    this.reader?.abort();
    const control = this.control();
    const error = sellerImageFileError(file);
    this.error.set(error ?? '');
    if (error) return;

    const reader = new FileReader();
    this.reader = reader;
    this.reading.set(true);
    control.markAsPending();
    reader.onload = () => {
      if (typeof reader.result === 'string' && SELLER_IMAGE_SOURCE.test(reader.result)) {
        control.setValue(reader.result);
        control.markAsDirty();
      } else {
        this.error.set('The image could not be read.');
      }
      this.finish(control);
    };
    reader.onerror = () => {
      this.error.set('The image could not be read.');
      this.finish(control);
    };
    reader.onabort = () => this.finish(control);
    reader.readAsDataURL(file);
  }

  remove(): void {
    this.control().setValue('');
    this.control().markAsDirty();
    this.error.set('');
  }

  ngOnDestroy(): void { this.reader?.abort(); }

  private finish(control: FormControl<string>): void {
    this.reader = undefined;
    this.reading.set(false);
    control.updateValueAndValidity();
  }
}
