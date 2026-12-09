// Module #12 AI Package Builder — the lines of the package. The company can change a quantity or take a line out.
import { DecimalPipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { lineTotal, type PackageLine } from '../package-builder.logic';

@Component({
  selector: 'app-package-lines',
  imports: [DecimalPipe],
  template: `
    <table>
      <thead>
        <tr><th>Item</th><th>Unit price</th><th>Quantity</th><th>Total</th><th><span class="visually-hidden">Remove</span></th></tr>
      </thead>
      <tbody>
        @for (line of lines(); track line.kind + line.id) {
          <tr>
            <td>{{ line.name }} <small class="kind">{{ line.kind }}</small></td>
            <td>{{ line.unitPrice | number: '1.2-2' }} {{ currency() }}</td>
            <td>
              <input type="number" min="1" [max]="line.maxQuantity" [value]="line.quantity" [attr.aria-label]="'Quantity of ' + line.name" (change)="onQuantityChange(line, $event)" />
            </td>
            <td>{{ total(line) | number: '1.2-2' }} {{ currency() }}</td>
            <td><button type="button" class="link" (click)="removed.emit(line)">Remove</button></td>
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    table { inline-size: 100%; border-collapse: collapse; }
    th, td { text-align: start; padding: var(--space-1); border-block-end: 1px solid var(--c-border); }
    input { inline-size: 5rem; }
    .kind { color: var(--c-muted); }
    .link { background: none; border: 0; color: var(--c-danger); text-decoration: underline; cursor: pointer; padding: 0; }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
  `,
})
export class PackageLinesComponent {
  readonly lines = input.required<PackageLine[]>();
  readonly currency = input('JOD');

  readonly quantityChanged = output<{ line: PackageLine; quantity: number }>();
  readonly removed = output<PackageLine>();

  readonly total = lineTotal;

  onQuantityChange(line: PackageLine, changeEvent: Event): void {
    const typed = Number((changeEvent.target as HTMLInputElement).value);
    this.quantityChanged.emit({ line, quantity: typed });
  }
}
