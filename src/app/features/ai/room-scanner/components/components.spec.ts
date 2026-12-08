import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '@data/models/product.model';
import type { ScanResult } from '../room-scanner.logic';
import { MarkerPhotoComponent } from './marker-photo.component';
import { PhotoUploaderComponent } from './photo-uploader.component';
import { ScanResultComponent } from './scan-result.component';

const chair = { id: 'p1', name: 'Gold chair', images: [], offerType: 'sale', salePrice: 10, currency: 'JOD', quantity: { total: 100, sold: 0 } } as unknown as Product;

const result: ScanResult = {
  photos: ['data:image/jpeg;base64,AAA', 'data:image/jpeg;base64,BBB'],
  roomType: 'Hall',
  estimatedAreaM2: 120,
  placements: [
    { kind: 'chair', item: 'Chairs', x: 40, y: 60, reason: 'Open floor', photoIndex: 0 },
    { kind: 'stage', item: 'Stage', x: 50, y: 20, reason: '', photoIndex: 1 },
  ],
  items: [
    { key: '0', kind: 'chair', query: 'chair', quantity: 30, product: chair },
    { key: '1', kind: 'stage', query: 'stage', quantity: 1, product: null },
  ],
};

describe('PhotoUploaderComponent', () => {
  function open() {
    const fixture = TestBed.createComponent(PhotoUploaderComponent);
    const chosen = vi.fn<(files: File[]) => void>();
    fixture.componentInstance.photosChosen.subscribe((files) => chosen(files));
    fixture.detectChanges();
    const choose = (...files: File[]) => {
      fixture.componentInstance.onFilesChange({ target: { files } } as unknown as Event);
      fixture.detectChanges();
    };
    return { fixture, chosen, choose, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
  }
  const picture = (name = 'room.jpg') => new File(['x'], name, { type: 'image/jpeg' });

  it('accepts 1 to 3 pictures and shows their names', () => {
    const { chosen, choose, text } = open();

    choose(picture('a.jpg'), picture('b.jpg'));

    expect(chosen).toHaveBeenCalledWith([expect.any(File), expect.any(File)]);
    expect(text()).toContain('a.jpg');
  });

  it('refuses more than 3 pictures', () => {
    const { chosen, choose, text } = open();

    choose(picture(), picture(), picture(), picture());

    expect(chosen).toHaveBeenLastCalledWith([]);
    expect(text()).toContain('at most 3 photos');
  });

  it('refuses a file that is not a picture', () => {
    const { chosen, choose, text } = open();

    choose(new File(['x'], 'notes.pdf', { type: 'application/pdf' }));

    expect(chosen).toHaveBeenLastCalledWith([]);
    expect(text()).toContain('picture files only');
  });

  it('refuses a picture that is too big', () => {
    const { chosen, choose, text } = open();
    const huge = picture('huge.jpg');
    Object.defineProperty(huge, 'size', { value: 11 * 1024 * 1024 });

    choose(huge);

    expect(chosen).toHaveBeenLastCalledWith([]);
    expect(text()).toContain('too big');
  });
});

describe('MarkerPhotoComponent', () => {
  it('draws a numbered dot at the percentage position', () => {
    const fixture = TestBed.createComponent(MarkerPhotoComponent);
    fixture.componentRef.setInput('src', 'data:image/jpeg;base64,AAA');
    fixture.componentRef.setInput('alt', 'Photo 1');
    fixture.componentRef.setInput('markers', [{ number: 3, x: 40, y: 60, label: 'Chairs' }]);
    fixture.detectChanges();

    const dot = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.dot');
    expect(dot?.textContent?.trim()).toBe('3');
    expect(dot?.style.left).toBe('40%');
    expect(dot?.style.top).toBe('60%');
  });
});

describe('ScanResultComponent', () => {
  function open(scanResult: ScanResult = result, canAddToRequirements = true) {
    const fixture = TestBed.createComponent(ScanResultComponent);
    fixture.componentRef.setInput('result', scanResult);
    fixture.componentRef.setInput('canAddToRequirements', canAddToRequirements);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, element, text: () => element.textContent ?? '' };
  }

  it('says the area is estimated, never exact', () => {
    const { text } = open();

    expect(text()).toContain('Estimated area: about 120 m²');
    expect(text()).toContain('not a measurement');
  });

  it('shows each photo before and after, with its own dots', () => {
    const { element } = open();

    expect(element.querySelectorAll('.compare').length).toBe(2);
    expect(element.querySelectorAll('app-marker-photo').length).toBe(2);
    const dotsOfSecondPhoto = element.querySelectorAll('app-marker-photo')[1].querySelectorAll('.dot');
    expect(Array.from(dotsOfSecondPhoto).map((dot) => dot.textContent?.trim())).toEqual(['2']);
  });

  it('numbers the legend and links a place to the real product', () => {
    const { text } = open();

    expect(text()).toContain('Chairs');
    expect(text()).toContain('Product: Gold chair');
  });

  it('shows "no match" for an item without a product, and the cost of the others', () => {
    const { text } = open();

    expect(text()).toContain('No matching product on the platform.');
    expect(text()).toContain('30 × 10.000 JOD');
    expect(text()).toContain('Cost to buy: 300.00 JOD');
  });

  it('says so when nothing matches, and cannot add to the cart', () => {
    const { text, element } = open({ ...result, items: [{ key: '0', kind: 'stage', query: 'stage', quantity: 1, product: null }] });

    expect(text()).toContain('We could not match any suggestion');
    expect(element.querySelector<HTMLButtonElement>('.buttons button')?.disabled).toBe(true);
  });

  it('hides the requirements button when the user has no events', () => {
    const { text } = open(result, false);

    expect(text()).not.toContain('Add to event requirements');
  });

  it('tells the page what the user pressed', () => {
    const fixture = TestBed.createComponent(ScanResultComponent);
    fixture.componentRef.setInput('result', result);
    fixture.componentRef.setInput('canAddToRequirements', true);
    const pressed: string[] = [];
    fixture.componentInstance.addToCartClicked.subscribe(() => pressed.push('cart'));
    fixture.componentInstance.addToRequirementsClicked.subscribe(() => pressed.push('requirements'));
    fixture.componentInstance.retakeClicked.subscribe(() => pressed.push('retake'));
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.buttons button').forEach((button) => button.click());

    expect(pressed).toEqual(['cart', 'requirements', 'retake']);
  });
});
