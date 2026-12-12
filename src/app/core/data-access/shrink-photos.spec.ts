import { describe, expect, it, vi } from 'vitest';
import { findPhotos, photoTarget, shrinkPhoto, shrinkPhotosInRow } from './shrink-photos';

const bigPhoto = (letter: string, length: number) => 'data:image/png;base64,' + letter.repeat(length);

describe('shrink photos before saving to MockAPI', () => {
  it('finds every data:image photo, also inside objects and lists, but not links', () => {
    const row = { name: 'Chair', images: [bigPhoto('A', 10), 'https://example.com/chair.jpg'], company: { logoUrl: bigPhoto('B', 10) } };
    expect(findPhotos(row)).toEqual([bigPhoto('A', 10), bigPhoto('B', 10)]);
  });

  it('shares the size budget between the photos of one row', () => {
    expect(photoTarget(1)).toBe(70_000);
    expect(photoTarget(2)).toBe(35_000);
    expect(photoTarget(20)).toBe(3_500);
    expect(photoTarget(40)).toBe(3_000);
  });

  it('does not touch a row whose photos are already small', async () => {
    const row = { images: [bigPhoto('A', 100)] };
    const shrinkOne = vi.fn();
    expect(await shrinkPhotosInRow(row, shrinkOne)).toBe(row);
    expect(shrinkOne).not.toHaveBeenCalled();
  });

  it('replaces a photo that is too big and keeps everything else the same', async () => {
    const row = { name: 'Screen', images: [bigPhoto('A', 90_000), 'https://example.com/screen.jpg'], price: 25 };
    const shrinkOne = vi.fn(async () => 'data:image/webp;base64,small');

    const saved = await shrinkPhotosInRow(row, shrinkOne);

    expect(shrinkOne).toHaveBeenCalledWith(bigPhoto('A', 90_000), 70_000);
    expect(saved).toEqual({ name: 'Screen', images: ['data:image/webp;base64,small', 'https://example.com/screen.jpg'], price: 25 });
    expect(row.images[0]).toBe(bigPhoto('A', 90_000)); // the original row is not changed
  });

  it('gives the photo back unchanged when the browser cannot read it', async () => {
    // A fake Image that always fails to load, like a broken picture.
    class BrokenImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        setTimeout(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', BrokenImage);
    const notAPicture = bigPhoto('A', 50);
    expect(await shrinkPhoto(notAPicture, 10)).toBe(notAPicture);
    vi.unstubAllGlobals();
  });
});
