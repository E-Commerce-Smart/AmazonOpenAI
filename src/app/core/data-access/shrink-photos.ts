// OWNER: Wadea (wadea) — makes photos small enough for MockAPI before a row is saved.
//
// Why: a photo chosen from a file is saved inside the row as text ("data:image/...;base64,...").
// MockAPI refuses a request bigger than about 100 KB ("413 Payload Too Large"), but one phone photo
// or one AI-enhanced picture is often 300 KB to several MB. So before saving, every photo of that kind
// is drawn again, smaller, as a WebP (or JPEG) picture until it fits.
// Photos given as a link (https://...) are never changed.

/** All the photos of one row together must stay under this many characters (MockAPI's limit is about 100 KB). */
const PHOTOS_BUDGET = 70_000;
/** One photo never needs to be smaller than this (a small thumbnail), even when a row has many photos, like a cart. */
const SMALLEST_PHOTO_TARGET = 3_000;
/** Each try draws the picture with this longest side (pixels) and this quality, until it is small enough. */
const SHRINK_STEPS: { longestSide: number; quality: number }[] = [
  { longestSide: 1000, quality: 0.82 },
  { longestSide: 800, quality: 0.75 },
  { longestSide: 640, quality: 0.7 },
  { longestSide: 480, quality: 0.65 },
  { longestSide: 360, quality: 0.6 },
  // Thumbnails: a cart or an order keeps a small copy of each item's photo.
  { longestSide: 240, quality: 0.6 },
  { longestSide: 160, quality: 0.6 },
  { longestSide: 96, quality: 0.6 },
];
const PHOTO_PREFIX = 'data:image/';
/** A photo that is not read within this time is saved as it is, so a save never hangs. */
const LOAD_TIME_LIMIT_MS = 5000;

/** Makes one photo smaller than `maxLength` characters. */
export type ShrinkOnePhoto = (photo: string, maxLength: number) => Promise<string>;

export function isPhotoText(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(PHOTO_PREFIX);
}

/** Every "data:image/..." text inside the row (also inside objects and lists). */
export function findPhotos(value: unknown): string[] {
  if (isPhotoText(value)) return [value];
  if (Array.isArray(value)) return value.flatMap((item) => findPhotos(item));
  if (value && typeof value === 'object') return Object.values(value).flatMap((item) => findPhotos(item));
  return [];
}

/** How many characters each photo may use, when the row has `photoCount` photos. */
export function photoTarget(photoCount: number): number {
  if (photoCount <= 1) return PHOTOS_BUDGET;
  return Math.max(SMALLEST_PHOTO_TARGET, Math.floor(PHOTOS_BUDGET / photoCount));
}

/** A copy of the row where every photo that is too big is replaced by a smaller one. */
export async function shrinkPhotosInRow<T>(row: T, shrinkOne: ShrinkOnePhoto = shrinkPhoto): Promise<T> {
  const photos = findPhotos(row);
  const target = photoTarget(photos.length);
  const tooBig = photos.some((photo) => photo.length > target);
  if (!tooBig) return row;

  const smaller = new Map<string, string>();
  for (const photo of photos) {
    if (photo.length > target && !smaller.has(photo)) smaller.set(photo, await shrinkOne(photo, target));
  }
  return replacePhotos(row, smaller) as T;
}

function replacePhotos(value: unknown, smaller: Map<string, string>): unknown {
  if (isPhotoText(value)) return smaller.get(value) ?? value;
  if (Array.isArray(value)) return value.map((item) => replacePhotos(item, smaller));
  if (value && typeof value === 'object') {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) copy[key] = replacePhotos(item, smaller);
    return copy;
  }
  return value;
}

/**
 * Draws the photo again, smaller, in the browser. If the browser cannot do it (no canvas),
 * the photo is returned unchanged and MockAPI decides.
 */
export async function shrinkPhoto(photo: string, maxLength: number): Promise<string> {
  try {
    const image = await loadImage(photo);
    let smallest = photo;
    for (const step of SHRINK_STEPS) {
      const drawn = drawSmaller(image, step.longestSide, step.quality);
      if (drawn.length < smallest.length) smallest = drawn;
      if (drawn.length <= maxLength) return drawn;
    }
    return smallest;
  } catch {
    return photo;
  }
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => reject(new Error('The photo took too long to read.')), LOAD_TIME_LIMIT_MS);
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      reject(new Error('The photo could not be read.'));
    };
    image.src = source;
  });
}

function drawSmaller(image: HTMLImageElement, longestSide: number, quality: number): string {
  const scale = Math.min(1, longestSide / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas in this browser.');

  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) return webp;

  // This browser cannot write WebP: use JPEG on a white background (JPEG has no transparency).
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}
