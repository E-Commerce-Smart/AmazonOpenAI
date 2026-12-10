export function productPhotos(images: string[]): string[] {
  return images.filter((image) => image.trim() && !isPlaceholderProductPhoto(image));
}

export function isPlaceholderProductPhoto(image: string): boolean {
  return /picsum\.photos\//i.test(image) || /\/seed\//i.test(image);
}
