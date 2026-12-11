// OWNER: Wadea (wadea) — tests of the page header (plain and hero look).
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PageHeaderComponent } from './page-header.component';

@Component({
  imports: [PageHeaderComponent],
  template: `
    <app-page-header id="plain" title="Plain" subtitle="No banner" />
    <app-page-header id="hero" hero title="Hero" subtitle="With banner" />
    <app-page-header id="off" [hero]="false" title="Off" />
    <app-page-header id="eyebrow" eyebrow="Equipment" title="With eyebrow" />
  `,
})
class HostComponent {}

describe('PageHeaderComponent', () => {
  it('shows the gradient banner only when `hero` is set', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const hasHero = (id: string) => root.querySelector(`#${id} header`)?.classList.contains('hero');
    expect(hasHero('plain')).toBe(false);
    expect(hasHero('hero')).toBe(true);
    expect(hasHero('off')).toBe(false);
  });

  it('shows the title and the subtitle', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#hero h1')?.textContent).toBe('Hero');
    expect(root.querySelector('#hero .sub')?.textContent).toBe('With banner');
  });

  it('shows the small eyebrow line only when it is given', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#eyebrow .eyebrow')?.textContent).toBe('Equipment');
    expect(root.querySelector('#plain .eyebrow')).toBeNull();
  });
});
