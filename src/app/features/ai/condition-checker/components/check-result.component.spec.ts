import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { CheckAnswer } from '../condition-checker.prompt';
import { CheckResultComponent, type ConfirmedRating } from './check-result.component';

const answer: CheckAnswer = {
  rating: 'fair',
  findings: [
    { type: 'wear', severity: 'low', note: 'Light wear.' },
    { type: 'crack', severity: 'high', note: 'Crack on the leg.' },
  ],
  confidence: 0.8,
};

async function create(value: CheckAnswer = answer) {
  await TestBed.configureTestingModule({ imports: [CheckResultComponent] }).compileComponents();
  const fixture = TestBed.createComponent(CheckResultComponent);
  fixture.componentRef.setInput('answer', value);
  fixture.componentRef.setInput('currentCondition', 'good');
  fixture.detectChanges();
  const saved: ConfirmedRating[] = [];
  let cancelCount = 0;
  fixture.componentInstance.saveClicked.subscribe((rating) => saved.push(rating));
  fixture.componentInstance.cancelClicked.subscribe(() => cancelCount++);
  const root = fixture.nativeElement as HTMLElement;
  const buttons = () => Array.from(root.querySelectorAll('button'));
  return { fixture, root, saved, cancelCount: () => cancelCount, buttons };
}

describe('CheckResultComponent', () => {
  it('shows the findings with the worst first, the suggestion and the confidence', async () => {
    const { root } = await create();
    const text = root.textContent ?? '';

    expect(text.indexOf('Crack on the leg.')).toBeGreaterThan(-1);
    expect(text.indexOf('Crack on the leg.')).toBeLessThan(text.indexOf('Light wear.'));
    expect(text).toContain('80% sure');
    expect(text).toContain('AI suggestion — check before you rely on it');
  });

  it('starts with the AI suggestion selected', async () => {
    const { fixture } = await create();

    expect(fixture.componentInstance.form.controls.rating.value).toBe('fair');
  });

  it('says when there are no findings', async () => {
    const { root } = await create({ ...answer, findings: [] });

    expect(root.textContent).toContain('No scratches or wear found');
  });

  it('warns when the AI is not sure', async () => {
    const { root } = await create({ ...answer, confidence: 0.3 });

    expect(root.textContent).toContain('The AI is not sure');
  });

  it('does not warn when the AI is sure', async () => {
    const { root } = await create();

    expect(root.textContent).not.toContain('The AI is not sure');
  });

  it('sends the confirmed suggestion with the note', async () => {
    const { fixture, saved } = await create();
    fixture.componentInstance.form.controls.companyNote.setValue('Checked');

    fixture.componentInstance.onSaveClick();

    expect(saved).toEqual([{ rating: 'fair', companyNote: 'Checked' }]);
  });

  it('sends the rating the company chose instead and changes the button text', async () => {
    const { fixture, saved } = await create();
    expect(fixture.componentInstance.saveLabel()).toBe('Confirm rating');

    fixture.componentInstance.form.controls.rating.setValue('damaged');

    expect(fixture.componentInstance.saveLabel()).toBe('Save my rating');
    fixture.componentInstance.onSaveClick();
    expect(saved[0].rating).toBe('damaged');
  });

  it('does not send a note that is too long', async () => {
    const { fixture, saved } = await create();
    fixture.componentInstance.form.controls.companyNote.setValue('x'.repeat(301));

    fixture.componentInstance.onSaveClick();

    expect(saved).toEqual([]);
  });

  it('does not send while it is already saving', async () => {
    const { fixture, saved } = await create();
    fixture.componentRef.setInput('isBusy', true);
    fixture.detectChanges();

    fixture.componentInstance.onSaveClick();

    expect(saved).toEqual([]);
  });

  it('tells the page when the company cancels', async () => {
    const { buttons, cancelCount } = await create();

    buttons().find((button) => button.textContent?.includes('Cancel'))?.click();

    expect(cancelCount()).toBe(1);
  });

  it('starts again from the suggestion when a new answer arrives', async () => {
    const { fixture } = await create();
    fixture.componentInstance.form.controls.rating.setValue('damaged');

    fixture.componentRef.setInput('answer', { ...answer, rating: 'good' });
    fixture.detectChanges();

    expect(fixture.componentInstance.form.controls.rating.value).toBe('good');
  });
});
