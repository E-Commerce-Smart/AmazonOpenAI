// Module #13 AI Event Schedule Generator — the editable table of the schedule. It only shows rows and reports edits;
// the page keeps the data and the rules.
import { Component, input, output } from '@angular/core';
import { ITEM_TYPES, MAX_SPEAKER_LENGTH, MAX_TITLE_LENGTH, problemOf, type RowProblem, type ScheduleItem } from '../schedule-generator.logic';

export interface RowChange {
  itemId: string;
  changes: Partial<Pick<ScheduleItem, 'title' | 'start' | 'end' | 'speaker' | 'type'>>;
}

@Component({
  selector: 'app-schedule-table',
  template: `
    <table>
      <thead>
        <tr><th>Start</th><th>End</th><th>Title</th><th>Speaker</th><th>Type</th><th><span class="visually-hidden">Remove</span></th></tr>
      </thead>
      <tbody>
        @for (item of items(); track item.id) {
          <tr [class.has-problem]="problem(item.id) !== ''">
            <td><input type="time" [value]="item.start" aria-label="Start time" (change)="onTextChange(item, 'start', $event)" /></td>
            <td><input type="time" [value]="item.end" aria-label="End time" (change)="onTextChange(item, 'end', $event)" /></td>
            <td>
              <input type="text" [value]="item.title" [attr.maxlength]="maxTitle" aria-label="Title" (change)="onTextChange(item, 'title', $event)" />
              @if (problem(item.id)) { <small class="problem" role="alert">{{ problem(item.id) }}</small> }
            </td>
            <td><input type="text" [value]="item.speaker" [attr.maxlength]="maxSpeaker" aria-label="Speaker" (change)="onTextChange(item, 'speaker', $event)" /></td>
            <td>
              <select [value]="item.type" aria-label="Type" (change)="onTypeChange(item, $event)">
                @for (type of types; track type) { <option [value]="type" [selected]="type === item.type">{{ type }}</option> }
              </select>
            </td>
            <td><button type="button" class="link" (click)="removed.emit(item.id)">Remove</button></td>
          </tr>
        }
      </tbody>
    </table>
    <button type="button" class="secondary" (click)="added.emit()">Add a row</button>
  `,
  styles: `
    table { inline-size: 100%; border-collapse: separate; border-spacing: 0; margin-block-end: var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); overflow: hidden; }
    th { text-align: start; padding: var(--space-2); background: var(--c-surface-2); color: var(--c-heading); font-size: var(--fs-sm); letter-spacing: .04em; text-transform: uppercase; }
    td { text-align: start; padding: var(--space-1) var(--space-2); border-block-start: 1px solid var(--c-border); vertical-align: top; }
    tbody tr:hover { background: var(--c-surface-2); }
    td input[type='text'] { inline-size: 100%; min-inline-size: 8rem; }
    .has-problem { background: color-mix(in srgb, var(--c-danger) 8%, transparent); }
    .problem { display: block; color: var(--c-danger); }
    .link { background: none; border: 0; color: var(--c-danger); text-decoration: underline; cursor: pointer; padding: 0; }
    .secondary { background: transparent; color: var(--c-text); border: 1px solid var(--c-border); }
    .visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); }
  `,
})
export class ScheduleTableComponent {
  readonly items = input.required<ScheduleItem[]>();
  readonly problems = input<RowProblem[]>([]);

  readonly changed = output<RowChange>();
  readonly removed = output<string>();
  readonly added = output<void>();

  readonly types = ITEM_TYPES;
  readonly maxTitle = MAX_TITLE_LENGTH;
  readonly maxSpeaker = MAX_SPEAKER_LENGTH;

  problem(itemId: string): string {
    return problemOf(this.problems(), itemId);
  }

  onTextChange(item: ScheduleItem, field: 'title' | 'start' | 'end' | 'speaker', changeEvent: Event): void {
    const value = (changeEvent.target as HTMLInputElement).value;
    this.changed.emit({ itemId: item.id, changes: { [field]: value } });
  }

  onTypeChange(item: ScheduleItem, changeEvent: Event): void {
    const value = (changeEvent.target as HTMLSelectElement).value;
    const type = ITEM_TYPES.find((candidate) => candidate === value);
    if (type) this.changed.emit({ itemId: item.id, changes: { type } });
  }
}
