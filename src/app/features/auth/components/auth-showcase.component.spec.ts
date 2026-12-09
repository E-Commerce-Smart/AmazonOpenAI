import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AuthShowcaseComponent } from './auth-showcase.component';

describe('AuthShowcaseComponent', () => {
  function render(inputs: Record<string, string> = {}): HTMLElement {
    const fixture = TestBed.createComponent(AuthShowcaseComponent);
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the home page photo as decoration (empty alt text) and the default text', () => {
    const element = render();

    const photo = element.querySelector('img') as HTMLImageElement;
    expect(photo.getAttribute('src')).toBe('home/olive-grove-reception.webp');
    expect(photo.getAttribute('alt')).toBe('');
    expect(element.querySelector('h2')?.textContent).toContain('Plan events people remember');
  });

  it('shows the text a page gives it', () => {
    const element = render({ heading: 'Start planning today', text: 'Create a free account.' });

    expect(element.querySelector('h2')?.textContent).toBe('Start planning today');
    expect(element.querySelector('.text')?.textContent).toBe('Create a free account.');
  });

  it('lists what the platform offers', () => {
    const element = render();

    expect(Array.from(element.querySelectorAll('.chips li')).map((item) => item.textContent?.trim())).toEqual([
      'Venues & catering',
      'Equipment rental',
      'AI event planner',
    ]);
  });
});
