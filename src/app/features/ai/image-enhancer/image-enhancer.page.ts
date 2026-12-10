import { Component, DestroyRef, inject, signal } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AiError, AiGateway } from '@core/ai';
import { DataStateComponent, FormFieldComponent, PageHeaderComponent } from '@shared/ui';
import { imageEnhancerPrompt, type EnhancementMode } from './image-enhancer.prompt';
import { imageValidationMessage, safeImageSource } from './image-enhancer.logic';

@Component({
  selector: 'app-image-enhancer',
  imports: [ReactiveFormsModule, DataStateComponent, FormFieldComponent, PageHeaderComponent],
  templateUrl: './image-enhancer.page.html',
  styleUrl: './image-enhancer.page.scss',
})
export class ImageEnhancerPage {
  private readonly gateway = inject(AiGateway);
  readonly mode = signal<EnhancementMode>('both');
  readonly original = signal('');
  readonly enhanced = signal('');
  readonly mock = signal(false);
  readonly position = signal(50);
  readonly loading = signal(false);
  readonly attempted = signal(false);
  readonly error = signal('');
  readonly uploadError = signal('');
  readonly feedback = signal('');
  readonly description = signal('');
  private file: File | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.releaseOriginal());
  }

  choose(file?: File): void {
    if (!file || this.loading()) return;
    const validationMessage = imageValidationMessage(file);
    if (validationMessage) {
      this.clearSelection();
      this.uploadError.set(validationMessage);
      return;
    }
    this.releaseOriginal();
    this.file = file;
    this.original.set(URL.createObjectURL(file));
    this.enhanced.set('');
    this.description.set('');
    this.position.set(50);
    this.error.set('');
    this.uploadError.set('');
    this.feedback.set('');
    this.attempted.set(false);
  }

  setMode(value: string): void {
    if (value === 'background' || value === 'lighting' || value === 'both') {
      this.mode.set(value);
    }
  }

  async run(): Promise<void> {
    if (!this.file || this.loading()) return;
    this.loading.set(true);
    this.attempted.set(true);
    this.error.set('');
    this.feedback.set('');
    this.enhanced.set('');
    try {
      const answer = await this.gateway.runJson(imageEnhancerPrompt, { mode: this.mode() }, [this.file]);
      this.mock.set(answer.text?.includes('Demo answer') ?? false);
      this.description.set(answer.data.description);
      const imageUrl = answer.data.imageUrl;
      if (imageUrl && safeImageSource(imageUrl)) {
        this.enhanced.set(imageUrl);
      } else if (this.mock()) {
        this.enhanced.set(this.original());
      } else {
        this.error.set('The image service did not return a usable result. Try again.');
      }
    } catch (error) {
      this.error.set(error instanceof AiError ? error.message : 'The image could not be processed. Try again.');
    } finally {
      this.loading.set(false);
    }
  }

  async useImage(): Promise<void> {
    if (!this.enhanced() || !this.file) return;
    try {
      const imageToCopy = this.mock() ? await this.fileAsDataUrl(this.file) : this.enhanced();
      await navigator.clipboard.writeText(imageToCopy);
      this.feedback.set(this.mock()
        ? 'Demo preview copied as the original image. The visual adjustment is preview-only.'
        : 'The enhanced image data was copied. Paste it into the product image field.');
    } catch {
      this.feedback.set('Clipboard access is unavailable. Download the image instead.');
    }
  }

  downloadImage(): void {
    if (!this.enhanced()) return;
    const link = document.createElement('a');
    link.href = this.enhanced();
    link.download = this.mock() ? 'product-image-demo.jpg' : 'product-image-enhanced.png';
    link.rel = 'noopener';
    link.click();
  }

  private releaseOriginal(): void {
    const originalUrl = this.original();
    if (originalUrl.startsWith('blob:')) URL.revokeObjectURL(originalUrl);
  }

  private clearSelection(): void {
    this.releaseOriginal();
    this.file = null;
    this.original.set('');
    this.enhanced.set('');
    this.description.set('');
    this.attempted.set(false);
    this.error.set('');
    this.feedback.set('');
  }

  private fileAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  }
}
