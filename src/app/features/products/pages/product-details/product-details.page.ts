import { Component, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';
import { AiSlot } from '@shared/ai-slot/ai-slot';

import { I18nService } from '@core/i18n/i18n.service';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '@core/auth/auth.service';
import { availableQuantity, quoteRental } from '@core/rental-engine/rental-engine';
import type { Product } from '@data/models/product.model';
import type { Rental } from '@data/models/rental.model';
import type { Review } from '@data/models/review.model';
import type { Comment } from '@data/models/comment.model';
import { ProductCardComponent } from '../../components/product-card.component';
import { ProductsRepository } from '@data/repositories/products.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { RentalsRepository } from '@data/repositories/rentals.repository';
import { CommentsRepository } from '@data/repositories/comments.repository';
import { ReactionsRepository } from '@data/repositories/reactions.repository';
import { ProductCartService } from '../../services/product-cart.service';
import { productPhotos } from '../../components/product-photo.logic';
import { ratingFromVisibleReviews } from './product-details.logic';

@Component({
  selector: 'app-product-details',
  imports: [RouterLink, ReactiveFormsModule, DataStateComponent, ProductCardComponent, AiSlot],
  templateUrl: './product-details.page.html',
  styleUrl: './product-details.page.scss',
})
export class ProductDetailsPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
  private readonly products = inject(ProductsRepository);
  private readonly reviewsRepo = inject(ReviewsRepository);
  private readonly rentalsRepo = inject(RentalsRepository);
  private readonly commentsRepo = inject(CommentsRepository);
  private readonly reactions = inject(ReactionsRepository);
  private readonly carts = inject(ProductCartService);
  readonly product = signal<Product | null>(null);
  readonly similar = signal<Product[]>([]);
  readonly rentals = signal<Rental[]>([]);
  readonly reviews = signal<Review[]>([]);
  readonly comments = signal<Comment[]>([]);
  readonly photo = signal(0);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly relatedError = signal('');
  readonly rentalsReady = signal(false);
  readonly busy = signal(false);
  readonly feedback = signal('');
  readonly cartAdded = signal(false);
  readonly quantity = signal(1);
  readonly rentQuantity = signal(1);
  readonly start = signal('');
  readonly end = signal('');
  readonly today = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  readonly reply = signal<string | null>(null);
  readonly deleting = signal<Comment | null>(null);
  readonly review = new FormGroup({
    rating: new FormControl(5, {
      nonNullable: true,
      validators: [Validators.min(1), Validators.max(5)],
    }),
    body: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(10), Validators.maxLength(1200)],
    }),
  });
  readonly comment = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(1200)],
  });
  readonly stock = computed(() => {
    const product = this.product();
    return product ? Math.max(0, product.quantity.total - product.quantity.sold) : 0;
  });
  readonly saleTotal = computed(() => {
    const item = this.product();
    const quantity = this.quantity();
    if (
      item?.salePrice == null ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > this.stock()
    )
      return null;
    return item.salePrice * quantity;
  });
  /** Which panel of the buy / rent card is open. Starts on rent when the item can be rented. */
  readonly mode = signal<'buy' | 'rent' | null>(null);
  readonly activeMode = computed<'buy' | 'rent'>(() => {
    const product = this.product();
    const chosen = this.mode();
    if (chosen === 'buy' && product?.salePrice != null) return 'buy';
    if (chosen === 'rent' && product?.rentPriceDaily != null) return 'rent';
    return product?.rentPriceDaily != null ? 'rent' : 'buy';
  });
  readonly tab = signal<'specs' | 'terms' | 'reviews'>('specs');
  readonly stars = [5, 4, 3, 2, 1];
  /** Width (in percent) of one bar of the rating summary. */
  starShare(stars: number): number {
    const all = this.reviews();
    if (!all.length) return 0;
    return Math.round((all.filter((row) => row.rating === stars).length / all.length) * 100);
  }
  readonly photos = computed(() => productPhotos(this.product()?.images ?? []));
  readonly currentPhoto = computed(() => this.photos()[this.photo()] ?? '');
  readonly displayedRating = computed(() => {
    const product = this.product();
    return product ? ratingFromVisibleReviews(product.rating, this.reviews()) : null;
  });
  readonly dateQuote = computed(() => {
    const p = this.product(),
      start = this.start(),
      end = this.end(),
      quantity = this.rentQuantity();
    if (
      !p ||
      p.rentPriceDaily == null ||
      !this.rentalsReady() ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      !start ||
      !end ||
      start < this.today ||
      start >= end ||
      start < p.availability.from.slice(0, 10) ||
      end > p.availability.to.slice(0, 10) ||
      p.availability.blockedDates?.some(
        (date) => date.slice(0, 10) >= start && date.slice(0, 10) < end,
      )
    )
      return null;
    const quote = quoteRental({
      quantity,
      unitPriceDaily: p.rentPriceDaily,
      startDate: start,
      endDate: end,
      deliveryFee: p.rentalTerms?.deliveryFee,
      depositAmount: p.rentalTerms?.depositAmount,
    });
    if (
      quote.days < (p.rentalTerms?.minDays ?? 1) ||
      quote.days > (p.rentalTerms?.maxDays ?? Infinity)
    )
      return null;
    return { ...quote, available: availableQuantity(p.quantity, this.rentals(), start, end) };
  });
  private request = 0;
  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(() => void this.load());
  }
  async load() {
    const request = ++this.request;
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.loading.set(true);
    this.error.set('');
    this.relatedError.set('');
    this.feedback.set('');
    this.cartAdded.set(false);
    this.product.set(null);
    this.rentalsReady.set(false);
    this.photo.set(0);
    this.similar.set([]);
    this.reviews.set([]);
    this.comments.set([]);
    this.reply.set(null);
    this.deleting.set(null);
    try {
      const item = await firstValueFrom(this.products.get(id));
      if (request !== this.request || item.status !== 'published') return;
      this.product.set(item);
      this.loading.set(false);
      const results = await Promise.allSettled([
        firstValueFrom(this.rentalsRepo.list({ productId: id })),
        firstValueFrom(this.reviewsRepo.list({ targetId: id, targetType: 'product' })),
        firstValueFrom(this.commentsRepo.list({ targetId: id, targetType: 'product' })),
        firstValueFrom(this.products.list({ categoryId: item.categoryId })),
      ] as const);
      if (request !== this.request) return;
      const [rentals, reviews, comments, products] = results;
      if (rentals.status === 'fulfilled') {
        this.rentals.set(rentals.value.filter((row) => row.productId === id));
        this.rentalsReady.set(true);
      }
      if (reviews.status === 'fulfilled')
        this.reviews.set(
          reviews.value.filter(
            (row) =>
              row.targetId === id && row.targetType === 'product' && row.status === 'visible',
          ),
        );
      if (comments.status === 'fulfilled')
        this.comments.set(
          comments.value.filter(
            (row) =>
              row.targetId === id && row.targetType === 'product' && row.status === 'visible',
          ),
        );
      if (products.status === 'fulfilled')
        this.similar.set(
          products.value
            .filter(
              (row) =>
                row.id !== id && row.categoryId === item.categoryId && row.status === 'published',
            )
            .slice(0, 4),
        );
      if (results.some((result) => result.status === 'rejected'))
        this.relatedError.set('Some product information could not be loaded.');
    } catch (error) {
      if (request === this.request && (error as { status?: number }).status !== 404)
        this.error.set('Unable to load this product.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }
  private async act(change: () => Promise<void>, success: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.feedback.set('');
    try {
      await change();
      this.feedback.set(success);
    } catch {
      this.feedback.set('The update could not be completed. Please try again.');
    } finally {
      this.busy.set(false);
    }
  }
  async buy(item: Product) {
    const user = this.auth.profile(),
      quantity = this.quantity(),
      price = item.salePrice;
    if (!user) {
      await this.router.navigate(['/auth/login'], {
        queryParams: { returnUrl: `/products/${item.id}` },
      });
      return;
    }
    if (price == null || !Number.isInteger(quantity) || quantity < 1 || quantity > this.stock())
      return;
    this.cartAdded.set(false);
    await this.act(() => this.carts.add(user.id, item, quantity), 'Added to your cart.');
    this.cartAdded.set(this.feedback() === 'Added to your cart.');
  }
  async postReview(item: Product) {
    const user = this.auth.profile(),
      { rating, body } = this.review.getRawValue();
    this.review.markAllAsTouched();
    if (!user || this.review.invalid || body.trim().length < 10) return;
    await this.act(async () => {
      const row = await firstValueFrom(
        this.reviewsRepo.create({
          userId: user.id,
          user: { displayName: user.displayName },
          targetId: item.id,
          targetType: 'product',
          rating,
          body: body.trim(),
          images: [],
          status: 'visible',
          helpfulCount: 0,
        }),
      );
      this.reviews.update((rows) => [...rows, row]);
      this.review.reset({ rating: 5, body: '' });
    }, 'Review posted.');
  }
  async postComment(item: Product) {
    const user = this.auth.profile(),
      body = this.comment.value.trim();
    if (!user || !body || this.comment.invalid) return;
    await this.act(async () => {
      const row = await firstValueFrom(
        this.commentsRepo.create({
          userId: user.id,
          user: { displayName: user.displayName },
          targetId: item.id,
          targetType: 'product',
          parentId: this.reply() ?? undefined,
          body,
          likeCount: 0,
          status: 'visible',
        }),
      );
      this.comments.update((rows) => [...rows, row]);
      this.comment.reset();
      this.reply.set(null);
    }, 'Comment posted.');
  }
  async removeComment() {
    const row = this.deleting();
    if (!row || row.userId !== this.auth.profile()?.id) return;
    await this.act(async () => {
      const hidden = await firstValueFrom(this.commentsRepo.update(row.id, { status: 'hidden' }));
      this.comments.update((rows) =>
        rows.map((comment) =>
          comment.id === hidden.id
            ? { ...comment, body: 'Comment removed.', status: 'hidden' }
            : comment,
        ),
      );
      this.deleting.set(null);
    }, 'Comment removed.');
  }
  async like(row: Comment) {
    const user = this.auth.profile();
    if (!user || row.status !== 'visible') return;
    await this.act(async () => {
      const list = await firstValueFrom(this.reactions.list({ commentId: row.id }));
      const matches = list.filter((item) => item.commentId === row.id);
      const existing = matches.find((item) => item.userId === user.id);
      if (existing) await firstValueFrom(this.reactions.delete(existing.id));
      else
        await firstValueFrom(
          this.reactions.create({ userId: user.id, commentId: row.id, type: 'like' }),
        );
      const latest = await firstValueFrom(this.reactions.list({ commentId: row.id }));
      const likeCount = latest.filter((item) => item.commentId === row.id).length;
      this.comments.update((rows) =>
        rows.map((item) => (item.id === row.id ? { ...item, likeCount } : item)),
      );
      await firstValueFrom(this.commentsRepo.update(row.id, { likeCount }));
    }, 'Reaction updated.');
  }
}
