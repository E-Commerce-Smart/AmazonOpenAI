import { Component, input, output, signal } from '@angular/core';

/** Keeps the event photo in the existing event record, with a bounded, resized image. */
@Component({
  selector: 'app-event-photo-upload',
  template: `
    <div class="photo-upload" [attr.aria-busy]="busy()">
      <label>Venue photo<input #fileInput type="file" accept="image/jpeg,image/png,image/webp" [disabled]="disabled() || busy()" (change)="choose(fileInput)" /></label>
      <p>Choose a JPG, PNG or WebP image, up to 5 MB.</p>
      @if (busy()) { <p role="status">Preparing your photo…</p> }
      @if (value()) { <img [src]="value()" alt="Venue photo preview" /><button type="button" [disabled]="disabled() || busy()" (click)="valueChange.emit(''); fileInput.value = ''">Remove photo</button> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
    </div>
  `,
  styles: `
    .photo-upload { padding:1rem; border:1px dashed #c9a7b7; border-radius:.8rem; background:#fffcf8; }
    label { display:grid; gap:.75rem; font-weight:600; color:#60344e; }
    input { max-width:100%; font:inherit; }
    input::file-selector-button, button { border:1px solid #60344e; border-radius:.6rem; padding:.55rem .8rem; background:#60344e; color:white; cursor:pointer; margin-inline-end:.75rem; }
    p { color:#7a5e6b; font-size:.8rem; } img { display:block; width:min(100%,20rem); max-height:12rem; object-fit:cover; border-radius:.6rem; margin-bottom:.75rem; }
    .error { color:#b3261e; } button:disabled { opacity:.5; }
  `,
})
export class EventPhotoUploadComponent {
  readonly value = input('');
  readonly disabled = input(false);
  readonly valueChange = output<string>();
  readonly processing = output<boolean>();
  readonly busy = signal(false);
  readonly error = signal('');

  async choose(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    if (!file || this.busy() || this.disabled()) return;
    this.error.set('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.error.set('Choose a JPG, PNG or WebP image smaller than 5 MB.'); input.value = ''; return;
    }
    this.busy.set(true); this.processing.emit(true);
    try {
      const url = URL.createObjectURL(file);
      try {
        const image = new Image(); image.src = url;
        await image.decode();
        const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Image processing unavailable');
        context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const photo = canvas.toDataURL('image/jpeg', .78);
        if (!photo.startsWith('data:image/jpeg;base64,') || photo.length > 900000) throw new Error('Image too large');
        this.valueChange.emit(photo);
      } finally { URL.revokeObjectURL(url); }
    } catch { this.error.set('Could not prepare this image. Try a smaller or different photo.'); }
    finally { this.busy.set(false); this.processing.emit(false); input.value = ''; }
  }
}
