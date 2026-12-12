// Module #2 AI Room Scanner — a photo with numbered dots on it (the "after" picture).
import { Component, input } from '@angular/core';
import type { Marker } from '../room-scanner.logic';

@Component({
  selector: 'app-marker-photo',
  template: `
    <div class="frame">
      <img [src]="src()" [alt]="alt()" />
      @for (marker of markers(); track marker.number) {
        <span class="dot" [style.left.%]="marker.x" [style.top.%]="marker.y" [attr.title]="marker.label" [attr.aria-label]="marker.number + ': ' + marker.label">{{ marker.number }}</span>
      }
    </div>
  `,
  styles: `
    /* left and top (not the logical properties) on purpose: a photo does not flip in right-to-left languages. */
    .frame { position: relative; line-height: 0; }
    img { inline-size: 100%; block-size: auto; border-radius: var(--radius); box-shadow: var(--shadow); }
    .dot { position: absolute; transform: translate(-50%, -50%); display: grid; place-items: center; inline-size: 1.7rem; block-size: 1.7rem; border-radius: 50%; background: var(--c-accent); color: #fff; font-size: var(--fs-sm); font-weight: 700; line-height: 1; border: 2px solid #fff; box-shadow: 0 0 0 3px rgb(96 52 78 / .35), var(--shadow); }
  `,
})
export class MarkerPhotoComponent {
  readonly src = input.required<string>();
  readonly alt = input.required<string>();
  readonly markers = input<Marker[]>([]);
}
