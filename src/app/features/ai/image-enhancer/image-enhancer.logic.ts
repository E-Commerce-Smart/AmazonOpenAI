const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

export function imageValidationMessage(file: Pick<File, 'type' | 'size'>): string {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) return 'Choose a JPEG, PNG or WebP image.';
  if (file.size <= 0) return 'The selected image is empty.';
  if (file.size > MAX_IMAGE_SIZE) return 'Choose an image smaller than 10 MB.';
  return '';
}

export function safeImageSource(value: string): boolean {
  return value.startsWith('data:image/') || value.startsWith('https://');
}
