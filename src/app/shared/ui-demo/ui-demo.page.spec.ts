// OWNER: Wadea (wadea) — tests of the UI kit style guide page.
import { TestBed } from '@angular/core/testing';
import { UiDemoPage } from './ui-demo.page';

describe('UiDemoPage', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('dir');
  });

  async function createPage(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(UiDemoPage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function buttonWithText(page: HTMLElement, text: string): HTMLButtonElement {
    const buttons = Array.from(page.querySelectorAll('button'));
    return buttons.find((button) => button.textContent?.trim() === text) as HTMLButtonElement;
  }

  it('shows every kit component', async () => {
    const page = await createPage();
    for (const tag of ['app-data-state', 'app-status-badge', 'app-rating-stars', 'app-data-table', 'app-pagination', 'app-form-field']) {
      expect(page.querySelector(tag)).not.toBeNull();
    }
  });

  it('the direction button switches the page to right-to-left', async () => {
    const page = await createPage();
    buttonWithText(page, 'RTL').click();
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
  });

  it('the loading button shows the skeleton', async () => {
    const fixture = TestBed.createComponent(UiDemoPage);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    buttonWithText(page, 'loading').click();
    await fixture.whenStable();
    expect(page.querySelector('app-loading-skeleton')).not.toBeNull();
  });
});
