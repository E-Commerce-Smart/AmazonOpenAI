import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { EventPhotoUploadComponent } from './event-photo-upload.component';

describe('EventPhotoUploadComponent', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  function picker(file: File): HTMLInputElement {
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });
    return input;
  }
  it('rejects unsupported and oversized files without replacing the current photo', async () => {
    const fixture = TestBed.createComponent(EventPhotoUploadComponent);
    const emit = vi.spyOn(fixture.componentInstance.valueChange, 'emit');
    for (const file of [new File(['bad'], 'photo.svg', { type: 'image/svg+xml' }), new File([new Uint8Array(5242881)], 'large.jpg', { type: 'image/jpeg' })]) {
      await fixture.componentInstance.choose(picker(file));
      expect(fixture.componentInstance.error()).toContain('5 MB');
    }
    expect(emit).not.toHaveBeenCalled();
  });
  it('resizes a selected image, emits a persistent photo, and releases the temporary URL', async () => {
    const fixture = TestBed.createComponent(EventPhotoUploadComponent);
    const emit = vi.spyOn(fixture.componentInstance.valueChange, 'emit');
    const processing = vi.spyOn(fixture.componentInstance.processing, 'emit');
    const create = vi.fn(() => 'blob:photo');
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
    vi.stubGlobal('Image', class { width = 2400; height = 1600; src = ''; decode = vi.fn().mockResolvedValue(undefined); });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ fillRect: vi.fn(), drawImage: vi.fn(), fillStyle: '' } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,YQ==');
    await fixture.componentInstance.choose(picker(new File(['image'], 'venue.jpg', { type: 'image/jpeg' })));
    expect(create).toHaveBeenCalled(); expect(revoke).toHaveBeenCalledWith('blob:photo');
    expect(emit).toHaveBeenCalledWith('data:image/jpeg;base64,YQ==');
    expect(processing.mock.calls).toEqual([[true], [false]]);
    expect(fixture.componentInstance.busy()).toBe(false);
  });
});
