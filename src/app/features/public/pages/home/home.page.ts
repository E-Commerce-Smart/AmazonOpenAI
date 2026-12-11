import { Component, inject, signal, computed } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { DataStateComponent } from '@shared/ui';
import { AiSlot } from '@shared/ai-slot/ai-slot';
import { I18nService } from '@core/i18n/i18n.service';
import { ProductsRepository } from '@data/repositories/products.repository';
import { CompaniesRepository } from '@data/repositories/companies.repository';
import { CategoriesRepository } from '@data/repositories/categories.repository';
import { SiteContentRepository } from '@data/repositories/site-content.repository';
import { PackagesRepository } from '@data/repositories/packages.repository';
import { ReviewsRepository } from '@data/repositories/reviews.repository';
import { HomeReviewsComponent } from '../../components/home-reviews.component';
import { HomeDiscoveryComponent } from '../../components/home-discovery.component';
import { FeaturedCompaniesComponent } from '../../components/featured-companies.component';
import { FeaturedEquipmentComponent } from '../../components/featured-equipment.component';

@Component({
  selector: 'app-home',
  imports: [RouterLink, ReactiveFormsModule, DataStateComponent, AiSlot, HomeReviewsComponent, HomeDiscoveryComponent, FeaturedCompaniesComponent, FeaturedEquipmentComponent],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
})
export class HomePage {
  readonly i18n = inject(I18nService);
  private readonly router = inject(Router);
  readonly search = new FormControl('', { nonNullable: true });
  private readonly productsRepository = inject(ProductsRepository);
  readonly products = signal<Awaited<ReturnType<typeof this.loadproducts>>>([]);
  readonly productsState = signal({ loading: true, error: '' });
  private async loadproducts() {
    const rows = await firstValueFrom(this.productsRepository.list());
    return rows
      .filter((row) => row.status === 'published')
      .sort((a, b) => b.rating.average - a.rating.average)
      .slice(0, 8);
  }
  async refreshproducts() {
    this.productsState.set({ loading: true, error: '' });
    try {
      this.products.set(await this.loadproducts());
      this.productsState.set({ loading: false, error: '' });
    } catch {
      this.productsState.set({
        loading: false,
        error: 'Unable to load products. Please try again.',
      });
    }
  }
  private readonly companiesRepository = inject(CompaniesRepository);
  readonly companies = signal<Awaited<ReturnType<typeof this.loadcompanies>>>([]);
  readonly companiesState = signal({ loading: true, error: '' });
  private async loadcompanies() {
    const rows = await firstValueFrom(this.companiesRepository.list());
    return rows.filter((row) => row.status === 'approved').slice(0, 6);
  }
  async refreshcompanies() {
    this.companiesState.set({ loading: true, error: '' });
    try {
      this.companies.set(await this.loadcompanies());
      this.companiesState.set({ loading: false, error: '' });
    } catch {
      this.companiesState.set({
        loading: false,
        error: 'Unable to load companies. Please try again.',
      });
    }
  }
  private readonly categoriesRepository = inject(CategoriesRepository);
  readonly categories = signal<Awaited<ReturnType<typeof this.loadcategories>>>([]);
  readonly categoriesState = signal({ loading: true, error: '' });
  private async loadcategories() {
    const rows = await firstValueFrom(this.categoriesRepository.list());
    return rows
      .filter((row) => row.isActive && row.type === 'product')
      .sort((first, second) => first.sortOrder - second.sortOrder);
  }
  async refreshcategories() {
    this.categoriesState.set({ loading: true, error: '' });
    try {
      this.categories.set(await this.loadcategories());
      this.categoriesState.set({ loading: false, error: '' });
    } catch {
      this.categoriesState.set({
        loading: false,
        error: 'Unable to load categories. Please try again.',
      });
    }
  }
  private readonly contentRepository = inject(SiteContentRepository);
  readonly content = signal<Awaited<ReturnType<typeof this.loadcontent>>>([]);
  readonly contentState = signal({ loading: true, error: '' });
  private async loadcontent() {
    const rows = await firstValueFrom(this.contentRepository.list());
    return rows.filter((row) => row.isActive);
  }
  async refreshcontent() {
    this.contentState.set({ loading: true, error: '' });
    try {
      this.content.set(await this.loadcontent());
      this.contentState.set({ loading: false, error: '' });
    } catch {
      this.contentState.set({ loading: false, error: 'Unable to load content. Please try again.' });
    }
  }
  private readonly packagesRepository = inject(PackagesRepository);
  readonly packages = signal<Awaited<ReturnType<typeof this.loadpackages>>>([]);
  readonly packagesState = signal({ loading: true, error: '' });
  private async loadpackages() {
    const rows = await firstValueFrom(this.packagesRepository.list());
    return rows.filter((row) => row.status === 'published');
  }
  async refreshpackages() {
    this.packagesState.set({ loading: true, error: '' });
    try {
      this.packages.set(await this.loadpackages());
      this.packagesState.set({ loading: false, error: '' });
    } catch {
      this.packagesState.set({
        loading: false,
        error: 'Unable to load packages. Please try again.',
      });
    }
  }
  private readonly reviewsRepository = inject(ReviewsRepository);
  readonly reviews = signal<Awaited<ReturnType<typeof this.loadreviews>>>([]);
  readonly reviewsState = signal({ loading: true, error: '' });
  private async loadreviews() {
    const rows = await firstValueFrom(this.reviewsRepository.list());
    return rows
      .filter((row) => row.status === 'visible')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 9);
  }
  async refreshreviews() {
    this.reviewsState.set({ loading: true, error: '' });
    try {
      this.reviews.set(await this.loadreviews());
      this.reviewsState.set({ loading: false, error: '' });
    } catch {
      this.reviewsState.set({ loading: false, error: 'Unable to load reviews. Please try again.' });
    }
  }
  readonly hero = computed(() =>
    this.content().find((row) => row.key === 'home-hero' && row.locale === this.i18n.language()),
  );
  constructor() {
    void this.refreshproducts();
    void this.refreshcompanies();
    void this.refreshcategories();
    void this.refreshcontent();
    void this.refreshpackages();
    void this.refreshreviews();
  }
  submit() {
    void this.router.navigate(['/products/search'], {
      queryParams: { q: this.search.value.trim() },
    });
  }
}
