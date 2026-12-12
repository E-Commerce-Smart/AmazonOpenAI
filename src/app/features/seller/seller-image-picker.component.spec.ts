import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { SELLER_IMAGE_SOURCE, SellerImagePickerComponent, sellerImageFileError } from './seller-image-picker.component';

describe('Seller image picker', () => {
  it('accepts saved HTTPS and raster data URLs but rejects SVG and script URLs', () => {
    expect(SELLER_IMAGE_SOURCE.test('https://example.com/photo.jpg')).toBe(true);
    expect(SELLER_IMAGE_SOURCE.test('data:image/png;base64,aW1hZ2U=')).toBe(true);
    expect(SELLER_IMAGE_SOURCE.test('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(SELLER_IMAGE_SOURCE.test('javascript:alert(1)')).toBe(false);
  });

  it('rejects unsupported, empty, and oversized files', () => {
    expect(sellerImageFileError({ type: 'image/svg+xml', size: 20 })).toContain('JPG');
    expect(sellerImageFileError({ type: 'image/png', size: 0 })).toContain('1 MB');
    expect(sellerImageFileError({ type: 'image/webp', size: 1024 * 1024 + 1 })).toContain('1 MB');
  });

  it('keeps a saved image until a new file has been read into the form', async () => {
    const control = new FormControl('https://example.com/saved.png', { nonNullable: true });
    const fixture = TestBed.createComponent(SellerImagePickerComponent);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('label', 'Photo');
    fixture.detectChanges();
    const picker = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(picker.type).toBe('file');
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe(control.value);
    const image = new File(['image'], 'photo.png', { type: 'image/png' });
    Object.defineProperty(picker, 'files', { value: [image] });
    const read = new Promise<string>((resolve) => {
      const subscription = control.valueChanges.subscribe((value) => {
        if (!value.startsWith('data:')) return;
        subscription.unsubscribe();
        resolve(value);
      });
    });
    picker.dispatchEvent(new Event('change'));
    expect(control.pending).toBe(true);
    expect(await read).toBe('data:image/png;base64,aW1hZ2U=');
    expect(control.pending).toBe(false);
  });
});
