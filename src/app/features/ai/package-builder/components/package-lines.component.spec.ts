import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { PackageLine } from '../package-builder.logic';
import { PackageLinesComponent } from './package-lines.component';

const lines: PackageLine[] = [
  { kind: 'product', id: 'p1', name: 'Gold chair', unitPrice: 5, quantity: 4, maxQuantity: 15 },
  { kind: 'service', id: 's1', name: 'Photographer', unitPrice: 150, quantity: 1, maxQuantity: 100 },
];

async function create() {
  await TestBed.configureTestingModule({ imports: [PackageLinesComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PackageLinesComponent);
  fixture.componentRef.setInput('lines', lines);
  fixture.detectChanges();
  const changes: Array<{ line: PackageLine; quantity: number }> = [];
  const removed: PackageLine[] = [];
  fixture.componentInstance.quantityChanged.subscribe((change) => changes.push(change));
  fixture.componentInstance.removed.subscribe((line) => removed.push(line));
  return { root: fixture.nativeElement as HTMLElement, changes, removed };
}

describe('PackageLinesComponent', () => {
  it('shows each line with its name, price and total', async () => {
    const { root } = await create();
    const text = root.textContent ?? '';

    expect(text).toContain('Gold chair');
    expect(text).toContain('Photographer');
    expect(text).toContain('20.00 JOD');
    expect(text).toContain('150.00 JOD');
  });

  it('limits the quantity input to the stock', async () => {
    const { root } = await create();

    expect(root.querySelector('input')?.getAttribute('max')).toBe('15');
  });

  it('tells the page when a quantity is changed', async () => {
    const { root, changes } = await create();
    const input = root.querySelector('input') as HTMLInputElement;
    input.value = '7';
    input.dispatchEvent(new Event('change'));

    expect(changes).toEqual([{ line: lines[0], quantity: 7 }]);
  });

  it('tells the page when a line is removed', async () => {
    const { root, removed } = await create();

    (root.querySelectorAll('button')[1] as HTMLButtonElement).click();

    expect(removed).toEqual([lines[1]]);
  });
});
