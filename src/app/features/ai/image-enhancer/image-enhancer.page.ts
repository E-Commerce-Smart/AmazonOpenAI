import { Component, inject, signal } from '@angular/core';

import { AiGateway } from '@core/ai/ai-gateway.service';
import { DestroyRef } from '@angular/core';

@Component({
  selector: 'app-image-enhancer',
  imports: [],
  templateUrl: './image-enhancer.page.html',
  styleUrl: './image-enhancer.page.scss',
})
export class ImageEnhancerPage {
  private readonly gateway = inject(AiGateway);
  readonly mode = signal('both');
  readonly original = signal('');
  readonly enhanced = signal('');
  readonly mock = signal(false);
  readonly position = signal(50);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly feedback = signal('');
  private file: File | null = null;
  constructor() {
    inject(DestroyRef).onDestroy(() => this.release());
  }
  private release() {
    if (this.original()) URL.revokeObjectURL(this.original());
  }
  choose(file?: File) {
    if (!file || this.loading()) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      this.error.set('Choose a JPEG, PNG or WebP image under 10 MB.');
      return;
    }
    this.release();
    this.file = file;
    this.original.set(URL.createObjectURL(file));
    this.enhanced.set('');
    this.error.set('');
    this.feedback.set('');
  }
  async run() {
    if (!this.file || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.feedback.set('');
    this.enhanced.set('');
    try {
      const answer = await this.gateway.run<{ imageUrl?: string }>({
        feature: 'image-enhancer',
        images: [this.file],
        params: { mode: this.mode() },
      });
      this.mock.set(answer.model === 'mock');
      if (answer.model !== 'mock' && !answer.data.imageUrl) {
        this.error.set('The provider did not return an enhanced image.');
        return;
      }
      this.enhanced.set(answer.data.imageUrl ?? this.original());
    } catch {
      this.error.set('The image could not be processed. Try again.');
    } finally {
      this.loading.set(false);
    }
  }
  async copy() {
    if (!this.enhanced()) return;
    try {
      let url = this.enhanced();
      if (this.mock() && this.file) {
        url = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(this.file!);
        });
      }
      await navigator.clipboard.writeText(url);
      this.feedback.set(
        this.mock()
          ? 'Original image copied. The demo adjustment is preview-only.'
          : 'Image URL copied.',
      );
    } catch {
      this.feedback.set('Clipboard access is unavailable.');
    }
  }
}
