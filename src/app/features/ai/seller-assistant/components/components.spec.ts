import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { Category } from '@data/models/category.model';
import { emptyListing, type ListingValues } from '../seller-assistant.logic';
import { ListingFormComponent } from './listing-form.component';
import { PhotoFieldComponent } from './photo-field.component';

const categories = [{ id: 'c1', name: 'Furniture' }, { id: 'c2', name: 'Sound' }] as Category[];
const filled: ListingValues = { ...emptyListing('Amman'), name: 'Gold chair', description: 'A nice gold chair', categoryId: 'c1', salePrice: 25, quantityTotal: 10 };

describe('PhotoFieldComponent', () => {
  function open() {
    const fixture = TestBed.createComponent(PhotoFieldComponent);
    const chosen = vi.fn<(file: File | null) => void>();
    fixture.componentInstance.photoChosen.subscribe((file) => chosen(file));
    fixture.detectChanges();
    const choose = (file: File | null) => {
      fixture.componentInstance.onFileChange({ target: { files: file ? [file] : [] } } as unknown as Event);
      fixture.detectChanges();
    };
    return { chosen, choose, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
  }

  it('gives a picture to the page', () => {
    const { chosen, choose } = open();
    const picture = new File(['x'], 'chair.jpg', { type: 'image/jpeg' });

    choose(picture);

    expect(chosen).toHaveBeenCalledWith(picture);
  });

  it('refuses a file that is not a picture', () => {
    const { chosen, choose, text } = open();

    choose(new File(['x'], 'notes.pdf', { type: 'application/pdf' }));

    expect(chosen).toHaveBeenLastCalledWith(null);
    expect(text()).toContain('Please choose a picture file.');
  });

  it('refuses a picture that is too big', () => {
    const { chosen, choose, text } = open();
    const huge = new File(['x'], 'huge.jpg', { type: 'image/jpeg' });
    Object.defineProperty(huge, 'size', { value: 11 * 1024 * 1024 });

    choose(huge);

    expect(chosen).toHaveBeenLastCalledWith(null);
    expect(text()).toContain('too big');
  });
});

describe('ListingFormComponent', () => {
  function open(values: ListingValues = filled, isImproving = false) {
    const fixture = TestBed.createComponent(ListingFormComponent);
    fixture.componentRef.setInput('values', values);
    fixture.componentRef.setInput('categories', categories);
    fixture.componentRef.setInput('isImproving', isImproving);
    const submitted = vi.fn<(values: ListingValues) => void>();
    const copied = vi.fn<(values: ListingValues) => void>();
    fixture.componentInstance.submitted.subscribe((emitted) => submitted(emitted));
    fixture.componentInstance.copyClicked.subscribe((emitted) => copied(emitted));
    fixture.detectChanges();
    return { fixture, form: fixture.componentInstance.form, submitted, copied, text: () => (fixture.nativeElement as HTMLElement).textContent ?? '' };
  }

  it('shows the values it is given and lets the category be chosen from the real ones', () => {
    const { form, text } = open();

    expect(form.getRawValue()).toMatchObject({ name: 'Gold chair', categoryId: 'c1', salePrice: 25 });
    expect(text()).toContain('Furniture');
    expect(text()).toContain('AI suggestion — check every field');
  });

  it('is filled again when new values arrive (the AI answered again)', () => {
    const { fixture, form } = open();

    fixture.componentRef.setInput('values', { ...filled, name: 'Silver chair' });
    fixture.detectChanges();

    expect(form.controls.name.value).toBe('Silver chair');
  });

  it('sends the values when everything is valid', () => {
    const { fixture, submitted } = open();

    fixture.componentInstance.onSubmit();

    expect(submitted).toHaveBeenCalledWith(expect.objectContaining({ name: 'Gold chair', categoryId: 'c1', salePrice: 25 }));
  });

  it('sends nothing and shows the errors when fields are empty', () => {
    const { fixture, submitted, text } = open(emptyListing());

    fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(submitted).not.toHaveBeenCalled();
    expect(text()).toContain('This field is required.');
    expect(text()).toContain('Enter a sale price.');
  });

  it('wants a category, a long enough description and a sensible stock', () => {
    const { fixture, form, submitted } = open();
    form.patchValue({ categoryId: '', description: 'short', quantityTotal: 0 });

    fixture.componentInstance.onSubmit();

    expect(submitted).not.toHaveBeenCalled();
    expect(form.controls.categoryId.hasError('required')).toBe(true);
    expect(form.controls.description.hasError('minlength')).toBe(true);
    expect(form.controls.quantityTotal.hasError('min')).toBe(true);
  });

  it('asks for the price that matches the offer', () => {
    const { fixture, form, submitted, text } = open();

    form.patchValue({ offerType: 'rent', rentPriceDaily: null });
    fixture.componentInstance.onSubmit();
    fixture.detectChanges();
    expect(submitted).not.toHaveBeenCalled();
    expect(text()).toContain('Enter a rent price per day.');

    form.patchValue({ rentPriceDaily: 4 });
    fixture.componentInstance.onSubmit();
    expect(submitted).toHaveBeenCalledTimes(1);

    form.patchValue({ offerType: 'both', salePrice: null });
    expect(form.errors).toEqual({ salePriceRequired: true });
  });

  it('says that the product is saved as a draft, and hides the stock when an existing product is improved', () => {
    const creating = open();
    expect(creating.text()).toContain('saved as a draft');
    expect(creating.text()).toContain('Create draft product');
    expect(creating.text()).toContain('Units in stock');

    const improving = open(filled, true);
    expect(improving.text()).toContain('Save changes');
    expect(improving.text()).not.toContain('Units in stock');
    expect(improving.text()).not.toContain('saved as a draft');
  });

  it('tells the page when the category guess matched nothing', () => {
    const fixture = TestBed.createComponent(ListingFormComponent);
    fixture.componentRef.setInput('categories', categories);
    fixture.componentRef.setInput('categoryNotFound', true);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('is not one of the platform categories');
  });

  it('copies the current text of the form', () => {
    const { fixture, copied } = open();

    fixture.componentInstance.onCopyClick();

    expect(copied).toHaveBeenCalledWith(expect.objectContaining({ name: 'Gold chair' }));
  });
});
