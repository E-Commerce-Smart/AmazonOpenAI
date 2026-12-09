import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { LayoutCheck } from '../layout-optimizer.logic';
import { LayoutChecksComponent } from './layout-checks.component';

const checks: LayoutCheck[] = [
  { id: 'capacity', label: 'Capacity', status: 'ok', detail: 'All guests have a seat.' },
  { id: 'aisle', label: 'Aisle width', status: 'warning', detail: 'Aisles are only 0.9 m wide.' },
  { id: 'venue', label: 'Venue limit', status: 'fail', detail: 'Too many guests.' },
];

describe('LayoutChecksComponent', () => {
  it('writes the status in words for every check', async () => {
    await TestBed.configureTestingModule({ imports: [LayoutChecksComponent] }).compileComponents();
    const fixture = TestBed.createComponent(LayoutChecksComponent);
    fixture.componentRef.setInput('checks', checks);
    fixture.detectChanges();
    const items = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('li'));

    expect(items.map((item) => item.className)).toEqual(['check ok', 'check warning', 'check fail']);
    expect(items[0].textContent).toContain('OK — Capacity: All guests have a seat.');
    expect(items[1].textContent).toContain('Warning');
    expect(items[2].textContent).toContain('Problem');
  });
});
