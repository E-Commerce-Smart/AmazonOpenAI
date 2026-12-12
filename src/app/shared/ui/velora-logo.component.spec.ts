import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { VeloraLogoComponent } from './velora-logo.component';

function render(inputs: Record<string, string | boolean> = {}) {
  const fixture = TestBed.createComponent(VeloraLogoComponent);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('VeloraLogoComponent', () => {
  it('shows the monogram and the wordmark in the horizontal and stacked logos', () => {
    expect(render({ variant: 'horizontal' }).querySelectorAll('img')).toHaveLength(2);
    TestBed.resetTestingModule();
    expect(render({ variant: 'stacked' }).querySelectorAll('img')).toHaveLength(2);
  });

  it('shows only the monogram in the monogram logo (the collapsed sidebar)', () => {
    const host = render({ variant: 'monogram', size: 'rail' });
    expect(host.querySelectorAll('img')).toHaveLength(1);
    expect(host.querySelector('img')?.getAttribute('src')).toBe('/brand/velora-monogram.webp');
  });

  it('shows the V mark as the first letter of VELORA in the letter logo (the navbar)', () => {
    const host = render({ variant: 'letter' });
    expect(host.querySelector('.monogram')).not.toBeNull();
    expect(host.querySelector('.word-after-v .wordmark')).not.toBeNull();
  });

  it('uses the ivory wordmark on a dark background and the plum one on a light background', () => {
    expect(render({ tone: 'dark' }).querySelector('.wordmark')?.getAttribute('src')).toBe('/brand/velora-wordmark-ivory.webp');
    TestBed.resetTestingModule();
    expect(render({ tone: 'light' }).querySelector('.wordmark')?.getAttribute('src')).toBe('/brand/velora-wordmark.webp');
  });

  it('is named "VELORA" for screen readers, unless a link around it already has the name', () => {
    const named = render();
    expect(named.getAttribute('role')).toBe('img');
    expect(named.getAttribute('aria-label')).toBe('VELORA');
    TestBed.resetTestingModule();
    const decorative = render({ decorative: true });
    expect(decorative.getAttribute('aria-hidden')).toBe('true');
    expect(decorative.getAttribute('aria-label')).toBeNull();
  });

  it('gives the pictures their real width and height, so they are never stretched', () => {
    const image = render().querySelector('.monogram') as HTMLImageElement;
    expect([image.getAttribute('width'), image.getAttribute('height')]).toEqual(['663', '404']);
  });
});
