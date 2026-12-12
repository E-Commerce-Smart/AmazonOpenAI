// A canvas where the user draws a signature (uses the installed `signature_pad` library).
// It sends the drawing as a PNG data URL, and only when something was drawn.
import { Component, ElementRef, OnDestroy, AfterViewInit, output, signal, viewChild } from '@angular/core';
import type SignaturePad from 'signature_pad';

@Component({
  selector: 'app-signature-canvas',
  template: `
    <canvas #canvas class="pad" width="500" height="180" aria-label="Draw your signature here"></canvas>
    @if (message()) { <p class="problem" role="alert">{{ message() }}</p> }
    <div class="buttons">
      <button type="button" (click)="clear()">Clear</button>
      <button type="button" class="primary" (click)="submit()">Sign contract</button>
    </div>
  `,
  styles: `
    .pad { inline-size: 100%; max-inline-size: 500px; border: 1.5px dashed var(--c-accent); border-radius: var(--radius-lg); background: #fff; touch-action: none; }
    .buttons { display: flex; gap: var(--space-2); margin-block-start: var(--space-2); }
    button { border-radius: var(--radius-pill); font-weight: 600; padding: 0.45rem 1.1rem; }
    .problem { color: var(--c-danger); }
    .primary { background: var(--c-accent); color: var(--c-on-accent); border-color: transparent; }
  `,
})
export class SignatureCanvasComponent implements AfterViewInit, OnDestroy {
  readonly signed = output<string>();
  readonly message = signal('');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private pad: SignaturePad | null = null;

  async ngAfterViewInit(): Promise<void> {
    try {
      const { default: SignaturePadClass } = await import('signature_pad');
      this.pad = new SignaturePadClass(this.canvas().nativeElement);
    } catch {
      this.message.set('The signature pad is not available on this device.');
    }
  }

  ngOnDestroy(): void {
    this.pad?.off();
  }

  clear(): void {
    this.pad?.clear();
    this.message.set('');
  }

  submit(): void {
    if (!this.pad || this.pad.isEmpty()) {
      this.message.set('Please draw your signature first.');
      return;
    }
    this.message.set('');
    this.signed.emit(this.pad.toDataURL('image/png'));
  }
}
