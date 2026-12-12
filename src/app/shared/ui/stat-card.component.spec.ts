// Tests of the number card: it shows the label and the value, and the change label only when it is given.
import { TestBed } from '@angular/core/testing';
import { StatCardComponent } from './stat-card.component';

function render(inputs: { label: string; value: string; change?: string; tone?: 'good' | 'wait' | 'bad' | 'neutral' }) {
  const fixture = TestBed.createComponent(StatCardComponent);
  fixture.componentRef.setInput('label', inputs.label);
  fixture.componentRef.setInput('value', inputs.value);
  if (inputs.change) fixture.componentRef.setInput('change', inputs.change);
  if (inputs.tone) fixture.componentRef.setInput('tone', inputs.tone);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('StatCardComponent', () => {
  it('shows the label and the value', () => {
    const root = render({ label: 'Revenue', value: 'JOD 18,420' });
    expect(root.querySelector('.label')?.textContent).toContain('Revenue');
    expect(root.querySelector('.value')?.textContent).toContain('JOD 18,420');
  });

  it('hides the change label when none is given', () => {
    const root = render({ label: 'Orders', value: '142' });
    expect(root.querySelector('.change')).toBeNull();
  });

  it('colours the change label with the chosen tone', () => {
    const root = render({ label: 'Orders', value: '142', change: '+8%', tone: 'good' });
    const change = root.querySelector('.change');
    expect(change?.textContent).toContain('+8%');
    expect(change?.classList.contains('good')).toBe(true);
  });
});
