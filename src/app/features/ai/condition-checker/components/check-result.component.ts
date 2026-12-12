// Module #11 AI Equipment Condition Checker — the findings and the suggested rating. The company confirms or changes
// the rating; nothing is saved until the company presses Save and confirms.
import { Component, effect, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormFieldComponent } from '@shared/ui';
import {
  CONDITIONS,
  confidencePercent,
  isLowConfidence,
  labelOfCondition,
  sortedFindings,
  type Condition,
} from '../condition-checker.logic';
import type { CheckAnswer } from '../condition-checker.prompt';

const MAX_NOTE_LENGTH = 300;

export interface ConfirmedRating {
  rating: Condition;
  companyNote: string;
}

@Component({
  selector: 'app-check-result',
  imports: [ReactiveFormsModule, FormFieldComponent],
  template: `
    <section class="result" aria-live="polite">
      <h2>What the AI found</h2>
      @if (answer().findings.length === 0) {
        <p>No scratches or wear found in the photos.</p>
      } @else {
        <ul class="findings">
          @for (finding of findings(); track $index) {
            <li><span class="badge" [class]="'badge ' + finding.severity">{{ finding.severity }}</span> <strong>{{ finding.type }}</strong> — {{ finding.note }}</li>
          }
        </ul>
      }

      <p>Suggested rating: <strong>{{ label(answer().rating) }}</strong> <span class="small">(the item is now: {{ label(currentCondition()) }})</span></p>
      <p class="small">The AI is {{ percent() }}% sure.</p>
      @if (isLowConfidence()) { <p class="problem" role="status">The AI is not sure. Look at the item yourself before you confirm.</p> }

      <form [formGroup]="form" (ngSubmit)="onSaveClick()" novalidate>
        <app-form-field label="Rating" hint="You decide. Keep the suggestion or choose another rating.">
          <select formControlName="rating">
            @for (condition of conditions; track condition) { <option [value]="condition">{{ label(condition) }}</option> }
          </select>
        </app-form-field>
        <app-form-field label="Your note (optional)" [control]="form.controls.companyNote">
          <textarea formControlName="companyNote" rows="3" maxlength="300"></textarea>
        </app-form-field>
        <p class="small">AI suggestion — check before you rely on it. Nothing is saved until you confirm.</p>
        <div class="buttons">
          <button type="submit" class="primary" [disabled]="isBusy()">{{ isBusy() ? 'Saving…' : saveLabel() }}</button>
          <button type="button" class="secondary" (click)="cancelClicked.emit()" [disabled]="isBusy()">Cancel</button>
        </div>
      </form>
    </section>
  `,
  styles: `
    .result { border: 1px solid var(--c-border); border-radius: var(--radius-lg); background: var(--c-surface); box-shadow: var(--shadow); padding: var(--space-4); margin-block-start: var(--space-3); }
    h2 { margin: 0 0 var(--space-3); font-family: var(--font-heading); font-size: var(--fs-lg); color: var(--c-heading); }
    .findings { display: grid; gap: var(--space-2); margin: 0 0 var(--space-3); padding: 0; list-style: none; }
    .findings li { padding: var(--space-2) var(--space-3); border: 1px solid var(--c-border); border-radius: var(--radius); background: var(--c-surface-2); }
    .badge { display: inline-block; padding: .1rem .6rem; border-radius: var(--radius-pill); font-size: var(--fs-xs); font-weight: 700; text-transform: uppercase; color: #fff; background: var(--c-muted); }
    .badge.high { background: var(--c-danger); }
    .badge.medium { background: var(--c-warning, #b7791f); }
    form { display: grid; gap: var(--space-3); margin-block-start: var(--space-3); padding: var(--space-3); border-radius: var(--radius-lg); background: var(--c-surface-2); }
    select, textarea { inline-size: 100%; max-inline-size: 28rem; }
    .buttons { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .small { color: var(--c-muted); font-size: var(--fs-md); }
    .problem { color: var(--c-danger); }
  `,
})
export class CheckResultComponent {
  readonly answer = input.required<CheckAnswer>();
  readonly currentCondition = input.required<Condition>();
  readonly isBusy = input(false);

  readonly saveClicked = output<ConfirmedRating>();
  readonly cancelClicked = output<void>();

  readonly conditions = CONDITIONS;
  readonly label = labelOfCondition;

  readonly form = new FormGroup({
    rating: new FormControl<Condition>('good', { nonNullable: true, validators: [Validators.required] }),
    companyNote: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(MAX_NOTE_LENGTH)] }),
  });

  constructor() {
    // A new answer starts with the AI's suggestion; the company can change it.
    effect(() => this.form.reset({ rating: this.answer().rating, companyNote: '' }));
  }

  findings() {
    return sortedFindings(this.answer().findings);
  }

  percent(): number {
    return confidencePercent(this.answer().confidence);
  }

  isLowConfidence(): boolean {
    return isLowConfidence(this.answer().confidence);
  }

  /** The button says what will happen: keep the suggestion, or save the rating the company chose. */
  saveLabel(): string {
    return this.form.controls.rating.value === this.answer().rating ? 'Confirm rating' : 'Save my rating';
  }

  onSaveClick(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.isBusy()) return;
    this.saveClicked.emit(this.form.getRawValue());
  }
}
