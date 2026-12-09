import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AiChatBoxComponent, AiResultCardComponent } from '@core/ai';

describe('AiResultCardComponent', () => {
  it('shows the answer, the items and the "check it" note, and tells which item was clicked', () => {
    const fixture = TestBed.createComponent(AiResultCardComponent);
    fixture.componentRef.setInput('title', 'Suggested');
    fixture.componentRef.setInput('text', 'Try these');
    fixture.componentRef.setInput('items', [{ type: 'product', id: '7', reason: 'Fits 50 guests' }]);
    fixture.componentRef.setInput('actionLabel', 'Add to cart');
    fixture.detectChanges();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('Try these');
    expect(element.textContent).toContain('product #7');
    expect(element.textContent).toContain('check it before you rely on it');

    let clicked: unknown;
    fixture.componentInstance.itemAction.subscribe((item) => (clicked = item));
    element.querySelector('button')!.click();
    expect(clicked).toEqual({ type: 'product', id: '7', reason: 'Fits 50 guests' });
  });

  it('shows no button when there is no action label', () => {
    const fixture = TestBed.createComponent(AiResultCardComponent);
    fixture.componentRef.setInput('items', [{ type: 'venue', id: '1', reason: 'x' }]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('button')).toBeNull();
  });
});

describe('AiChatBoxComponent', () => {
  it('sends the typed message once, trimmed, and clears the box; ignores an empty message', () => {
    const fixture = TestBed.createComponent(AiChatBoxComponent);
    fixture.detectChanges();
    const sent: string[] = [];
    fixture.componentInstance.sendMessage.subscribe((text) => sent.push(text));

    const element: HTMLElement = fixture.nativeElement;
    const box = element.querySelector('textarea')!;
    const form = element.querySelector('form')!;

    form.dispatchEvent(new Event('submit'));
    expect(sent).toEqual([]);

    box.value = '  chairs for 40  ';
    form.dispatchEvent(new Event('submit'));
    expect(sent).toEqual(['chairs for 40']);
    expect(box.value).toBe('');
  });

  it('shows the thinking and error messages', () => {
    const fixture = TestBed.createComponent(AiChatBoxComponent);
    fixture.componentRef.setInput('busy', true);
    fixture.componentRef.setInput('error', 'The AI is not available right now.');
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('thinking');
    expect(text).toContain('not available');
  });
});
