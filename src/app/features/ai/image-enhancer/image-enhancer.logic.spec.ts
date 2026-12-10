import { describe, expect, it } from 'vitest';
import { imageValidationMessage, safeImageSource } from './image-enhancer.logic';
import { parseImageEnhancerOutput } from './image-enhancer.prompt';

describe('image enhancer helpers', () => {
  it('accepts supported image files up to 10 MB', () => {
    expect(imageValidationMessage({ type: 'image/jpeg', size: 1024 } as File)).toBe('');
    expect(imageValidationMessage({ type: 'image/gif', size: 1024 } as File)).toContain('JPEG');
  });

  it('rejects oversized and empty files', () => {
    expect(imageValidationMessage({ type: 'image/png', size: 0 } as File)).toContain('empty');
    expect(imageValidationMessage({ type: 'image/png', size: 11 * 1024 * 1024 } as File)).toContain('10 MB');
  });

  it('accepts only secure image URLs from the model', () => {
    expect(safeImageSource('https://images.example/image.png')).toBe(true);
    expect(safeImageSource('data:image/png;base64,abc')).toBe(true);
    expect(safeImageSource('javascript:alert(1)')).toBe(false);
    expect(() => parseImageEnhancerOutput({ imageUrl: 'javascript:alert(1)' })).toThrow();
  });
});
