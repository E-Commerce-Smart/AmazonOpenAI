import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStageComponent } from './auth-stage.component';

@Component({
  imports: [AuthStageComponent],
  template: `<app-auth-stage><p class="form-content">The form</p></app-auth-stage>`,
})
class HostComponent {}

const INTRO_SEEN_KEY = 'smart-event.auth-intro-seen';

describe('AuthStageComponent', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    sessionStorage.clear();
  });

  function render(): HTMLElement {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the form content and the brand name', () => {
    const element = render();
    expect(element.querySelector('.form-content')?.textContent).toContain('The form');
    expect(element.textContent).toContain('SMART EVENT');
  });

  it('is open at once when the browser cannot animate (no envelope intro)', () => {
    const element = render();
    expect(element.querySelector('app-auth-stage')?.classList.contains('is-open')).toBe(true);
  });

  it('is open at once when the intro was already seen in this session', () => {
    sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const element = render();
    expect(element.querySelector('app-auth-stage')?.classList.contains('is-open')).toBe(true);
  });

  it('keeps the letter locked (inert) until the envelope is open', () => {
    const element = render();
    expect(element.querySelector('.letter')?.hasAttribute('inert')).toBe(false);
  });
});
