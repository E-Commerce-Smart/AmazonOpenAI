// OWNER: Wadea (wadea) — images for AI features: any File/Blob becomes a small JPEG data URL (longest side max 1024 px).
// Features just call prepareImage(file) and pass the result in AiRequest.images.

/** The size an image gets when its longest side may not be bigger than maxSize (never makes it bigger). */
export function fitInside(width: number, height: number, maxSize: number): { width: number; height: number } {
  const longestSide = Math.max(width, height);
  if (longestSide <= maxSize) return { width, height };
  const scale = maxSize / longestSide;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export async function prepareImage(file: Blob, maxSize = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const size = fitInside(bitmap.width, bitmap.height, maxSize);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot resize images.');
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
