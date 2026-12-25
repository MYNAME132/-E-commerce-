import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ProductService } from '../../../services/product.service';
import { CartService } from '../../../services/cart.service';
import { Product } from '../../../core/models/product.model';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    NgTemplateOutlet,
    ReactiveFormsModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSnackBarModule,
    MatChipsModule,
    MatDividerModule,
    MatTooltipModule,
  ],
  template: `
    @if (loading) {
      <div class="spinner-center"><mat-spinner /></div>
    } @else if (error) {
      <p class="error-text">{{ error }}</p>
    } @else if (product) {
      <div class="breadcrumb">
        <a routerLink="/products">Products</a>
        <mat-icon>chevron_right</mat-icon>
        <span>{{ product.name }}</span>
      </div>

      <div class="detail-layout">
        <div class="images">
          @if (product.media.length) {
            <img [src]="selectedImg" [alt]="product.name" class="main-image" />
            @if (product.media.length > 1) {
              <div class="thumbnail-row">
                @for (m of product.media; track m.id) {
                  <img
                    [src]="m.url"
                    [alt]="m.originalName"
                    class="thumbnail"
                    [class.thumbnail-active]="selectedImg === m.url"
                    (click)="selectedImg = m.url"
                  />
                }
              </div>
            }
          } @else {
            <div class="image-placeholder">
              <mat-icon>inventory_2</mat-icon>
            </div>
          }
        </div>

        <div class="info">
          <h1>{{ product.name }}</h1>
          <p class="price">{{ product.price | currency }}</p>
          <div class="detail-chips">
            <mat-chip [class]="product.stock > 0 ? 'chip-in-stock' : 'chip-out-stock'">
              {{ product.stock > 0 ? 'In stock: ' + product.stock : 'Out of stock' }}
            </mat-chip>
            @for (cat of product.categories; track cat.id) {
              <mat-chip class="chip-category">{{ cat.name }}</mat-chip>
            }
          </div>

          @if (product.description) {
            <mat-divider class="divider" />
            <p class="description">{{ product.description }}</p>
          }

          <mat-divider class="divider" />

          <div class="add-to-cart">
            <mat-form-field appearance="outline" class="qty-field">
              <mat-label>Qty</mat-label>
              <input matInput type="number" [formControl]="qtyControl" min="1" [max]="product.stock" />
            </mat-form-field>
            <button
              mat-raised-button
              color="primary"
              [disabled]="product.stock === 0 || isOwnProduct()"
              [matTooltip]="isOwnProduct() ? 'You cannot purchase your own product' : ''"
              (click)="addToCart()"
            >
              <mat-icon>add_shopping_cart</mat-icon>
              Add to Cart
            </button>
          </div>

          <div class="bottom-actions">
            <a mat-button routerLink="/products">
              <mat-icon>arrow_back</mat-icon> Back to Products
            </a>
            @if (canManage()) {
              <a mat-stroked-button color="primary" [routerLink]="['/products', product.id, 'edit']">
                <mat-icon>edit</mat-icon> Edit Product
              </a>
            }
          </div>
        </div>
      </div>

      <!-- Related products (same category) -->
      @if (relatedProducts.length) {
        <section class="product-row-section">
          <h2 class="row-title">Related Products</h2>
          <div class="product-row">
            @for (p of relatedProducts; track p.id) {
              <ng-container *ngTemplateOutlet="miniCard; context: { p: p }" />
            }
          </div>
        </section>
      }

      <!-- Newest products -->
      @if (newestProducts.length) {
        <section class="product-row-section">
          <h2 class="row-title">Newest Arrivals</h2>
          <div class="product-row">
            @for (p of newestProducts; track p.id) {
              <ng-container *ngTemplateOutlet="miniCard; context: { p: p }" />
            }
          </div>
        </section>
      }

      <ng-template #miniCard let-p="p">
        <div class="mini-card" [routerLink]="['/products', p.id]">
          <div class="mini-image">
            @if (p.media.length) {
              <img [src]="p.media[0].url" [alt]="p.name" />
            } @else {
              <mat-icon class="mini-placeholder-icon">inventory_2</mat-icon>
            }
          </div>
          <div class="mini-info">
            <p class="mini-name">{{ p.name }}</p>
            <p class="mini-price">{{ p.price | currency }}</p>
          </div>
        </div>
      </ng-template>
    }
  `,
  styles: [`
    .spinner-center { display: flex; justify-content: center; padding: 48px; }
    .error-text { color: #f44336; }
    .breadcrumb { display: flex; align-items: center; gap: 4px; margin-bottom: 24px; font-size: 14px; color: #666; }
    .breadcrumb a { color: inherit; text-decoration: none; }
    .breadcrumb a:hover { text-decoration: underline; }
    .breadcrumb mat-icon { font-size: 18px; width: 18px; height: 18px; }

    .detail-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
    @media (max-width: 768px) { .detail-layout { grid-template-columns: 1fr; } }

    .main-image { width: 100%; border-radius: 8px; object-fit: cover; max-height: 420px; }
    .thumbnail-row { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
    .thumbnail { width: 64px; height: 64px; object-fit: cover; border-radius: 6px; cursor: pointer; border: 2px solid transparent; transition: border-color 0.15s; }
    .thumbnail:hover { border-color: #3f51b5; }
    .thumbnail-active { border-color: #3f51b5; }
    .image-placeholder { background: #f5f5f5; height: 300px; border-radius: 8px; display: flex; align-items: center; justify-content: center; }
    .image-placeholder mat-icon { font-size: 80px; width: 80px; height: 80px; color: #bdbdbd; }

    .price { font-size: 28px; font-weight: 500; color: #3f51b5; margin: 8px 0; }
    .chip-in-stock { background-color: #e8f5e9 !important; }
    .chip-out-stock { background-color: #ffebee !important; }
    .chip-category { background: #e8eaf6 !important; color: #3f51b5 !important; }
    .detail-chips { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
    .divider { margin: 16px 0; }
    .description { color: #555; line-height: 1.6; }
    .add-to-cart { display: flex; align-items: center; gap: 12px; margin: 16px 0; }
    .qty-field { width: 80px; }
    .bottom-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

    /* Product rows */
    .product-row-section { margin-top: 48px; }
    .row-title { font-size: 20px; font-weight: 600; margin: 0 0 16px; color: #212121; }
    .product-row {
      display: flex; gap: 16px;
      overflow-x: auto; padding-bottom: 12px;
      scrollbar-width: thin; scrollbar-color: #e0e0e0 transparent;
    }
    .product-row::-webkit-scrollbar { height: 6px; }
    .product-row::-webkit-scrollbar-track { background: transparent; }
    .product-row::-webkit-scrollbar-thumb { background: #e0e0e0; border-radius: 3px; }

    .mini-card {
      flex: 0 0 180px; cursor: pointer; border-radius: 10px;
      border: 1px solid #f0f0f0; overflow: hidden;
      transition: box-shadow 0.2s, transform 0.2s;
      background: #fff;
    }
    .mini-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.12); transform: translateY(-2px); }
    .mini-image { height: 140px; background: #f5f5f5; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .mini-image img { width: 100%; height: 100%; object-fit: cover; }
    .mini-placeholder-icon { font-size: 40px; width: 40px; height: 40px; color: #bdbdbd; }
    .mini-info { padding: 10px 12px; }
    .mini-name { font-size: 13px; font-weight: 500; margin: 0 0 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #212121; }
    .mini-price { font-size: 13px; color: #3f51b5; font-weight: 600; margin: 0; }
  `],
})
export class ProductDetailComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private productService = inject(ProductService);
  private cartService = inject(CartService);
  auth = inject(AuthService);
  private snackBar = inject(MatSnackBar);
  private destroy$ = new Subject<void>();

  product: Product | null = null;
  newestProducts: Product[] = [];
  relatedProducts: Product[] = [];
  selectedImg = '';
  loading = true;
  error = '';
  qtyControl = new FormControl(1, [Validators.min(1)]);

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const id = params.get('id')!;
      this.loadProduct(id);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadProduct(id: string): void {
    this.loading = true;
    this.error = '';
    this.newestProducts = [];
    this.relatedProducts = [];
    this.qtyControl.setValue(1);

    this.productService.getProduct(id).subscribe({
      next: (p) => {
        this.product = p;
        this.selectedImg = p.media?.[0]?.url ?? '';
        this.loading = false;
        this.loadNewest(p.id);
        this.loadRelated(p);
      },
      error: () => {
        this.error = 'Product not found';
        this.loading = false;
      },
    });
  }

  private loadNewest(currentId: string): void {
    this.productService.getProducts(1, 9).subscribe({
      next: (res) => {
        this.newestProducts = res.items.filter((p) => p.id !== currentId).slice(0, 8);
      },
    });
  }

  private loadRelated(product: Product): void {
    if (!product.categories?.length) {
      return;
    }
    this.productService.getProducts(1, 9, undefined, undefined, product.categories[0].id).subscribe({
      next: (res) => {
        this.relatedProducts = res.items.filter((p) => p.id !== product.id).slice(0, 8);
      },
    });
  }

  isOwnProduct(): boolean {
    return !!this.auth.currentUser() && !!this.product && this.product.createdBy === this.auth.currentUser()!.id;
  }

  canManage(): boolean {
    if (!this.auth.isLoggedIn() || !this.product) {
      return false;
    }
    if (this.auth.isAdmin()) {
      return true;
    }
    return this.product.createdBy === this.auth.currentUser()?.id;
  }

  addToCart(): void {
    if (!this.product) {
      return;
    }
    const qty = this.qtyControl.value ?? 1;
    for (let i = 0; i < qty; i++) {
      this.cartService.addItem(this.product);
    }
    this.snackBar.open(`Added ${qty}x ${this.product.name} to cart`, '', { duration: 2500 });
  }
}
