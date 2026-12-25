import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatMenuModule } from '@angular/material/menu';
import { ProductService } from '../../../services/product.service';
import { CartService } from '../../../services/cart.service';
import { AuthService } from '../../../services/auth.service';
import { CategoryService } from '../../../services/category.service';
import { Product, ProductSort } from '../../../core/models/product.model';
import { Category } from '../../../core/models/category.model';
import { PaginatedResponse } from '../../../core/models/pagination.model';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatPaginatorModule,
    MatSnackBarModule,
    MatChipsModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatMenuModule,
  ],
  template: `
    <div class="page-header">
      <h1 class="page-title">Products</h1>
      <div class="header-actions">
        <div class="icon-group">
          <button mat-button [matMenuTriggerFor]="sortMenu" class="sort-btn">
            <mat-icon>sort</mat-icon>
            <span class="sort-label">{{ sortLabel }}</span>
            <mat-icon class="chevron">arrow_drop_down</mat-icon>
          </button>
          <mat-menu #sortMenu="matMenu">
            <button mat-menu-item (click)="setSort(null)" [class.active-sort]="sortCtrl.value === null">Newest</button>
            <button mat-menu-item (click)="setSort(ProductSort.CREATED)" [class.active-sort]="sortCtrl.value === ProductSort.CREATED">Newest first</button>
            <button mat-menu-item (click)="setSort(ProductSort.POPULARITY)" [class.active-sort]="sortCtrl.value === ProductSort.POPULARITY">Most viewed</button>
            <button mat-menu-item (click)="setSort(ProductSort.RELEVANCE)" [class.active-sort]="sortCtrl.value === ProductSort.RELEVANCE">Relevance</button>
          </mat-menu>
          <div class="divider-v"></div>
          <button mat-icon-button (click)="toggleSearch()" [color]="searchOpen ? 'primary' : ''" matTooltip="Search">
            <mat-icon>search</mat-icon>
          </button>
        </div>
        @if (auth.isLoggedIn()) {
          <a mat-raised-button color="primary" routerLink="/products/new">
            <mat-icon>add</mat-icon> New Product
          </a>
        }
      </div>
    </div>

    @if (searchOpen) {
      <div class="search-row">
        <mat-form-field appearance="outline" class="search-field">
          <mat-label>Search products</mat-label>
          <input matInput [formControl]="searchCtrl" placeholder='e.g. "running shoes"' #searchInput />
          @if (searchCtrl.value) {
            <button matSuffix mat-icon-button (click)="clearSearch()"><mat-icon>close</mat-icon></button>
          }
        </mat-form-field>
      </div>
    }

    @if (categories.length) {
      <div class="category-bar">
        <button
          class="cat-chip"
          [class.cat-chip-active]="selectedCategoryId === null"
          (click)="selectCategory(null)"
        >All</button>
        @for (cat of categories; track cat.id) {
          <button
            class="cat-chip"
            [class.cat-chip-active]="selectedCategoryId === cat.id"
            (click)="selectCategory(cat.id)"
          >{{ cat.name }}</button>
        }
      </div>
    }

    @if (loading) {
      <div class="spinner-center"><mat-spinner /></div>
    } @else if (error) {
      <p class="error-text">{{ error }}</p>
    } @else {
      <div class="product-grid">
        @for (product of products; track product.id) {
          <mat-card class="product-card" [routerLink]="['/products', product.id]">
            <div class="product-image">
              @if (product.media.length) {
                <img [src]="product.media[0].url" [alt]="product.name" />
              } @else {
                <mat-icon class="placeholder-icon">inventory_2</mat-icon>
              }
            </div>
            <mat-card-header>
              <mat-card-title>{{ product.name }}</mat-card-title>
              <mat-card-subtitle>{{ product.price | currency }}</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              @if (product.description) {
                <p class="description">{{ product.description }}</p>
              }
              <div class="card-chips">
                <mat-chip [class]="product.stock > 0 ? 'chip-in-stock' : 'chip-out-stock'">
                  {{ product.stock > 0 ? 'In stock: ' + product.stock : 'Out of stock' }}
                </mat-chip>
                @for (cat of product.categories; track cat.id) {
                  <mat-chip class="chip-category" (click)="$event.stopPropagation(); selectCategory(cat.id)">{{ cat.name }}</mat-chip>
                }
              </div>
            </mat-card-content>
            <mat-card-actions (click)="$event.stopPropagation()">
              <button
                mat-raised-button
                color="accent"
                [disabled]="product.stock === 0 || isOwnProduct(product)"
                [matTooltip]="isOwnProduct(product) ? 'You cannot purchase your own product' : ''"
                (click)="addToCart(product)"
              >
                <mat-icon>add_shopping_cart</mat-icon>
                Add to Cart
              </button>
              @if (canManage(product)) {
                <button mat-icon-button color="primary" (click)="goToEdit(product)" title="Edit">
                  <mat-icon>edit</mat-icon>
                </button>
                <button mat-icon-button color="warn" (click)="deleteProduct(product)" title="Delete">
                  <mat-icon>delete</mat-icon>
                </button>
              }
            </mat-card-actions>
          </mat-card>
        }
      </div>

      @if (total > pageSize) {
        <mat-paginator
          [length]="total"
          [pageSize]="pageSize"
          [pageIndex]="pageIndex"
          [pageSizeOptions]="[20, 40]"
          (page)="onPage($event)"
        />
      }
    }
  `,
  styles: [`
    .page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
    .page-title { margin: 0; }
    .header-actions { display: flex; align-items: center; gap: 12px; }
    .icon-group {
      display: flex; align-items: center;
      border: 1px solid #e0e0e0; border-radius: 8px;
      overflow: hidden; background: #fff;
    }
    .sort-btn { border-radius: 0; padding: 0 8px 0 12px; height: 36px; min-width: 0; font-size: 13px; font-weight: 500; letter-spacing: 0; }
    .sort-btn .sort-label { margin: 0 2px; }
    .sort-btn .chevron { font-size: 18px; width: 18px; height: 18px; }
    .divider-v { width: 1px; height: 24px; background: #e0e0e0; }
    ::ng-deep .icon-group .mat-mdc-icon-button { width: 36px; height: 36px; border-radius: 0; }
    .active-sort { font-weight: 600; color: #3f51b5; }
    .search-row { margin-bottom: 12px; }
    .search-field { width: 100%; }
    .category-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 20px; }
    .cat-chip { border: 1px solid #e0e0e0; background: #fff; border-radius: 16px; padding: 4px 14px; font-size: 13px; cursor: pointer; transition: all 0.15s; color: #555; }
    .cat-chip:hover { border-color: #3f51b5; color: #3f51b5; }
    .cat-chip-active { background: #3f51b5; color: #fff; border-color: #3f51b5; }
    .cat-chip-active:hover { background: #303f9f; border-color: #303f9f; color: #fff; }
    .card-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
    .chip-category { background: #e8eaf6 !important; color: #3f51b5 !important; font-size: 11px !important; cursor: pointer; }
    .spinner-center { display: flex; justify-content: center; padding: 48px; }
    .product-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .product-card { display: flex; flex-direction: column; cursor: pointer; }
    .product-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.15); transition: box-shadow 0.2s; }
    .product-image { height: 180px; background: #f5f5f5; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .product-image img { width: 100%; height: 100%; object-fit: cover; }
    .placeholder-icon { font-size: 64px; width: 64px; height: 64px; color: #bdbdbd; }
    .description { font-size: 14px; color: #666; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .chip-in-stock { background-color: #e8f5e9 !important; }
    .chip-out-stock { background-color: #ffebee !important; }
    .error-text { color: #f44336; }
  `],
})
export class ProductListComponent implements OnInit, OnDestroy {
  private productService = inject(ProductService);
  private categoryService = inject(CategoryService);
  private cartService = inject(CartService);
  private router = inject(Router);
  private snackBar = inject(MatSnackBar);
  private destroy$ = new Subject<void>();
  auth = inject(AuthService);

  readonly ProductSort = ProductSort;

  products: Product[] = [];
  categories: Category[] = [];
  selectedCategoryId: string | null = null;
  total = 0;
  pageIndex = 0;
  pageSize = 20;
  loading = true;
  error = '';
  searchOpen = false;

  searchCtrl = new FormControl('');
  sortCtrl = new FormControl<ProductSort | null>(null);

  get sortLabel(): string {
    switch (this.sortCtrl.value) {
      case ProductSort.POPULARITY: return 'Most viewed';
      case ProductSort.RELEVANCE: return 'Relevance';
      case ProductSort.CREATED: return 'Newest';
      default: return 'Sort';
    }
  }

  ngOnInit(): void {
    this.categoryService.getAll().subscribe({
      next: (cats) => { this.categories = cats; },
    });

    this.searchCtrl.valueChanges.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      takeUntil(this.destroy$),
    ).subscribe(() => {
      this.pageIndex = 0;
      this.load();
    });

    this.load();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  selectCategory(id: string | null): void {
    this.selectedCategoryId = id;
    this.pageIndex = 0;
    this.load();
  }

  load(): void {
    this.loading = true;
    const q = this.searchCtrl.value ?? undefined;
    const sort = this.sortCtrl.value ?? undefined;
    this.productService.getProducts(this.pageIndex + 1, this.pageSize, q || undefined, sort || undefined, this.selectedCategoryId || undefined).subscribe({
      next: (res: PaginatedResponse<Product>) => {
        this.products = res.items;
        this.total = res.total;
        this.loading = false;
      },
      error: () => {
        this.error = 'Failed to load products';
        this.loading = false;
      },
    });
  }

  onPage(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.load();
  }

  setSort(value: ProductSort | null): void {
    this.sortCtrl.setValue(value);
    this.pageIndex = 0;
    this.load();
  }

  toggleSearch(): void {
    this.searchOpen = !this.searchOpen;
    if (!this.searchOpen && this.searchCtrl.value) {
      this.searchCtrl.setValue('');
    }
  }

  clearSearch(): void {
    this.searchCtrl.setValue('');
  }

  isOwnProduct(product: Product): boolean {
    return !!this.auth.currentUser() && product.createdBy === this.auth.currentUser()!.id;
  }

  canManage(product: Product): boolean {
    if (!this.auth.isLoggedIn()) {
      return false;
    }
    if (this.auth.isAdmin()) {
      return true;
    }
    return product.createdBy === this.auth.currentUser()?.id;
  }

  goToEdit(product: Product): void {
    this.router.navigate(['/products', product.id, 'edit']);
  }

  addToCart(product: Product): void {
    this.cartService.addItem(product);
    this.snackBar.open(`${product.name} added to cart`, '', { duration: 2500 });
  }

  deleteProduct(product: Product): void {
    if (!confirm(`Delete "${product.name}"?`)) {
      return;
    }
    this.productService.deleteProduct(product.id).subscribe({
      next: () => { this.snackBar.open('Product deleted', '', { duration: 2000 }); this.load(); },
      error: () => this.snackBar.open('Delete failed', '', { duration: 2000 }),
    });
  }
}
