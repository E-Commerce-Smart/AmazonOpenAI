// OWNER: Wadea (wadea) — shared UI kit. A simple read-only table: you give columns and rows, it draws them.
//
//   columns = [{ key: 'name', label: 'Name' }, { key: 'status', label: 'Status' }];
//   <app-data-table [columns]="columns" [rows]="items()" caption="Events" (rowClick)="open($event)" />
//
// Need buttons or badges inside a cell? Build your own table in your feature; this one is for plain values.
import { Component, input, output } from '@angular/core';

export interface TableColumn {
  /** Property name on the row object. */
  key: string;
  label: string;
}

@Component({
  selector: 'app-data-table',
  template: `
    <div class="wrap">
      <table>
        @if (caption()) { <caption>{{ caption() }}</caption> }
        <thead>
          <tr>@for (c of columns(); track c.key) { <th scope="col">{{ c.label }}</th> }</tr>
        </thead>
        <tbody>
          @for (row of rows(); track $index) {
            <tr [class.clickable]="true" [style.--row]="$index" (click)="rowClick.emit(row)">
              @for (c of columns(); track c.key) { <td>{{ cell(row, c.key) }}</td> }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .wrap { overflow-x: auto; border: 1px solid var(--c-border); border-radius: var(--radius-lg); box-shadow: var(--shadow); background: var(--c-surface); }
    table { inline-size: 100%; border-collapse: collapse; background: var(--c-surface); }
    caption { text-align: start; padding: var(--space-2) 0; color: var(--c-muted); }
    th, td { text-align: start; padding: var(--space-2) var(--space-3); border-block-end: 1px solid var(--c-border); }
    th { font-weight: 700; background: var(--c-surface-2); color: var(--c-heading); font-size: .85rem; letter-spacing: .02em; }
    tbody tr:last-child td { border-block-end: 0; }
    /* rows slide in one after the other */
    tbody tr { animation: row-in 280ms var(--ease) backwards; animation-delay: calc(var(--row, 0) * 30ms); transition: background-color var(--speed) var(--ease); }
    .clickable { cursor: pointer; }
    .clickable:hover { background: var(--c-accent-soft); }
    @keyframes row-in { from { opacity: 0; transform: translateX(-8px); } }
  `,
})
export class DataTableComponent {
  readonly columns = input.required<TableColumn[]>();
  readonly rows = input.required<Record<string, unknown>[]>();
  readonly caption = input('');
  readonly rowClick = output<Record<string, unknown>>();

  protected cell(row: Record<string, unknown>, key: string): string {
    const v = row[key];
    return v === null || v === undefined ? '' : String(v);
  }
}
