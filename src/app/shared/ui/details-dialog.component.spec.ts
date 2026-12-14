import { TestBed } from '@angular/core/testing';
import { DetailsDialogComponent } from './details-dialog.component';

describe('DetailsDialogComponent', () => {
  async function setup() {
    const fixture = TestBed.createComponent(DetailsDialogComponent);
    fixture.componentRef.setInput('title', 'Orange');
    let closeCount = 0;
    fixture.componentInstance.closed.subscribe(() => closeCount++);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    return { element, closed: () => closeCount };
  }

  const click = (element: HTMLElement, selector: string) => element.querySelector<HTMLElement>(selector)!.click();

  it('shows the title', async () => {
    const { element } = await setup();
    expect(element.querySelector('h2')!.textContent).toContain('Orange');
  });

  it('closes with the Close button, the background and Escape', async () => {
    const { element, closed } = await setup();
    click(element, '.close');
    click(element, '.backdrop');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed()).toBe(3);
  });

  it('stays open when the click is inside the popup', async () => {
    const { element, closed } = await setup();
    click(element, '.dialog');
    expect(closed()).toBe(0);
  });
});
