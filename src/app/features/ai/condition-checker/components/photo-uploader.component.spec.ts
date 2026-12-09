import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PhotoUploaderComponent } from './photo-uploader.component';

async function create() {
  await TestBed.configureTestingModule({ imports: [PhotoUploaderComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PhotoUploaderComponent);
  fixture.detectChanges();
  const chosen: File[][] = [];
  fixture.componentInstance.photosChosen.subscribe((files) => chosen.push(files));
  const root = fixture.nativeElement as HTMLElement;
  function choose(files: File[]) {
    const input = root.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }
  return { fixture, root, chosen, choose };
}

const picture = (name = 'a.jpg') => new File(['x'], name, { type: 'image/jpeg' });

describe('PhotoUploaderComponent', () => {
  it('passes good pictures on and shows their names', async () => {
    const { choose, chosen, root } = await create();

    choose([picture('a.jpg'), picture('b.jpg')]);

    expect(chosen[0]).toHaveLength(2);
    expect(root.textContent).toContain('a.jpg');
    expect(root.textContent).toContain('b.jpg');
  });

  it('refuses more than four pictures', async () => {
    const { choose, chosen, root } = await create();

    choose(Array.from({ length: 5 }, () => picture()));

    expect(chosen[0]).toEqual([]);
    expect(root.textContent).toContain('at most 4');
  });

  it('refuses files that are not pictures', async () => {
    const { choose, chosen, root } = await create();

    choose([new File(['x'], 'a.pdf', { type: 'application/pdf' })]);

    expect(chosen[0]).toEqual([]);
    expect(root.textContent).toContain('picture files only');
  });

  it('refuses a picture bigger than 10 MB', async () => {
    const { choose, chosen, root } = await create();
    const big = picture();
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });

    choose([big]);

    expect(chosen[0]).toEqual([]);
    expect(root.textContent).toContain('too big');
  });

  it('clears an old problem after a good choice', async () => {
    const { choose, root } = await create();

    choose([new File(['x'], 'a.pdf', { type: 'application/pdf' })]);
    choose([picture()]);

    expect(root.textContent).not.toContain('picture files only');
  });
});
