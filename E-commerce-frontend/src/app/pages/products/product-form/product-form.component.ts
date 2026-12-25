import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { ProductService } from '../../../services/product.service';
import { MediaService } from '../../../services/media.service';
import { CategoryService } from '../../../services/category.service';
import { Product } from '../../../core/models/product.model';
import { Media } from '../../../core/models/product.model';
import { Category } from '../../../core/models/category.model';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    FormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatDividerModule,
    MatSnackBarModule,
    MatTooltipModule,
    MatCheckboxModule,
  ],
  template: `
    <div class="breadcrumb">
      <a routerLink="/products">Products</a>
      <mat-icon>chevron_right</mat-icon>
      <span>{{ isEdit ? 'Edit Product' : 'New Product' }}</span>
    </div>

    @if (loadingProduct) {
      <div class="spinner-center"><mat-spinner /></div>
    } @else {
      <div class="form-layout">

        <!-- Left: product fields -->
        <mat-card class="form-card">
          <mat-card-header>
            <mat-card-title>{{ isEdit ? 'Edit Product' : 'New Product' }}</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <form [formGroup]="form" (ngSubmit)="save()">
              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Name</mat-label>
                <input matInput formControlName="name" />
                <mat-error>Name is required</mat-error>
              </mat-form-field>

              <mat-form-field appearance="outline" class="full-width">
                <mat-label>Description</mat-label>
                <textarea matInput formControlName="description" rows="4"></textarea>
              </mat-form-field>

              <div class="row-fields">
                <mat-form-field appearance="outline" class="half-width">
                  <mat-label>Price ($)</mat-label>
                  <input matInput type="number" formControlName="price" min="0" step="0.01" />
                  <mat-error>Enter a positive price</mat-error>
                </mat-form-field>

                <mat-form-field appearance="outline" class="half-width">
                  <mat-label>Stock</mat-label>
                  <input matInput type="number" formControlName="stock" min="0" />
                  <mat-error>Enter 0 or more</mat-error>
                </mat-form-field>
              </div>

              @if (isEdit && auth.isAdmin()) {
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Relevance Score (0–100)</mat-label>
                  <input matInput type="number" formControlName="relevanceScore" min="0" max="100" />
                  <mat-hint>Higher = surfaces more prominently in relevance-sorted listings.</mat-hint>
                  <mat-error>Must be between 0 and 100</mat-error>
                </mat-form-field>
              }

              <div class="categories-section">
                <p class="categories-label">Categories</p>
                @if (allCategories.length) {
                  <div class="categories-list">
                    @for (cat of allCategories; track cat.id) {
                      <mat-checkbox
                        [checked]="isCategorySelected(cat.id)"
                        (change)="toggleCategory(cat.id, $event.checked)"
                      >{{ cat.name }}</mat-checkbox>
                    }
                  </div>
                } @else {
                  <p class="categories-empty">No categories yet — create some in <a routerLink="/admin/categories">Admin → Categories</a>.</p>
                }
              </div>

              @if (error) {
                <p class="error-text">{{ error }}</p>
              }
            </form>
          </mat-card-content>
          <mat-card-actions align="end">
            <a mat-button routerLink="/products">Cancel</a>
            <button mat-raised-button color="primary" [disabled]="saving || form.invalid" (click)="save()">
              @if (saving) {
                <mat-spinner diameter="20" />
              } @else {
                {{ isEdit ? 'Save Changes' : 'Create Product' }}
              }
            </button>
          </mat-card-actions>
        </mat-card>

        <!-- Right: images (only available after product exists) -->
        <mat-card class="images-card">
          <mat-card-header>
            <mat-card-title>Images</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            @if (!productId) {
              <div class="images-placeholder">
                <mat-icon>image</mat-icon>
                <p>Save the product first to add images</p>
              </div>
            } @else {
              <!-- Existing images -->
              @if (media.length) {
                <div class="image-grid">
                  @for (m of media; track m.id) {
                    <div class="image-item">
                      <img [src]="m.url" [alt]="m.originalName" />
                      @if (m.displayOrder != null) {
                        <span class="order-badge" matTooltip="Display order">#{{ m.displayOrder }}</span>
                      }
                      <button
                        mat-icon-button
                        color="warn"
                        class="delete-btn"
                        [disabled]="deletingId === m.id"
                        (click)="deleteImage(m)"
                        title="Remove image"
                      >
                        <mat-icon>close</mat-icon>
                      </button>
                    </div>
                  }
                </div>
              } @else {
                <div class="images-placeholder">
                  <mat-icon>image_not_supported</mat-icon>
                  <p>No images yet</p>
                </div>
              }

              <mat-divider class="divider" />

              <!-- Upload order input -->
              <mat-form-field appearance="outline" class="order-input">
                <mat-label>Display Order for next upload</mat-label>
                <input matInput type="number" [(ngModel)]="uploadDisplayOrder" min="0" placeholder="e.g. 1" />
                <mat-hint>Lower = shown first. Leave blank for no preference.</mat-hint>
              </mat-form-field>

              <!-- Upload -->
              <div class="upload-area" (click)="fileInput.click()" (dragover)="$event.preventDefault()" (drop)="onDrop($event)">
                @if (uploading) {
                  <mat-spinner diameter="32" />
                  <p>Uploading…</p>
                } @else {
                  <mat-icon>cloud_upload</mat-icon>
                  <p>Click or drag & drop to upload</p>
                  <span class="upload-hint">JPG, PNG, GIF — max 10 MB</span>
                }
              </div>
              <input #fileInput type="file" accept="image/*" hidden (change)="onFileSelected($event)" />
            }
          </mat-card-content>
        </mat-card>

      </div>
    }
  `,
  styles: [`
    .breadcrumb { display: flex; align-items: center; gap: 4px; margin-bottom: 24px; font-size: 14px; color: #666; }
    .breadcrumb a { color: inherit; text-decoration: none; }
    .breadcrumb a:hover { text-decoration: underline; }
    .breadcrumb mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .spinner-center { display: flex; justify-content: center; padding: 48px; }
    .form-layout { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; align-items: start; }
    @media (max-width: 768px) { .form-layout { grid-template-columns: 1fr; } }
    .form-card, .images-card { padding: 8px; }
    .full-width { width: 100%; margin-bottom: 16px; display: block; }
    .row-fields { display: flex; gap: 16px; }
    .half-width { flex: 1; margin-bottom: 16px; }
    .error-text { color: #f44336; font-size: 14px; }
    .categories-section { margin-bottom: 16px; }
    .categories-label { font-size: 12px; color: rgba(0,0,0,0.6); margin: 0 0 8px; }
    .categories-list { display: flex; flex-direction: column; gap: 4px; }
    .categories-empty { font-size: 13px; color: #9e9e9e; margin: 0; }
    .categories-empty a { color: #3f51b5; }

    /* Images */
    .images-placeholder { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 32px; color: #bdbdbd; }
    .images-placeholder mat-icon { font-size: 48px; width: 48px; height: 48px; }
    .image-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 8px; margin-bottom: 8px; }
    .image-item { position: relative; border-radius: 6px; overflow: hidden; aspect-ratio: 1; }
    .image-item img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .delete-btn { position: absolute; top: 2px; right: 2px; background: rgba(0,0,0,0.5) !important; color: white !important; width: 28px; height: 28px; }
    .delete-btn mat-icon { font-size: 16px; width: 16px; height: 16px; line-height: 16px; }
    .order-badge { position: absolute; bottom: 4px; left: 4px; background: rgba(0,0,0,0.6); color: white; font-size: 11px; font-weight: 600; padding: 1px 5px; border-radius: 4px; }
    .divider { margin: 16px 0; }
    .order-input { width: 100%; margin-bottom: 12px; display: block; }
    .upload-area {
      border: 2px dashed #bdbdbd; border-radius: 8px; padding: 32px 16px;
      display: flex; flex-direction: column; align-items: center; gap: 8px;
      cursor: pointer; color: #888; transition: border-color 0.2s;
    }
    .upload-area:hover { border-color: #3f51b5; color: #3f51b5; }
    .upload-area mat-icon { font-size: 36px; width: 36px; height: 36px; }
    .upload-hint { font-size: 12px; color: #bdbdbd; }
  `],
})
export class ProductFormComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private productService = inject(ProductService);
  private mediaService = inject(MediaService);
  private categoryService = inject(CategoryService);
  private snackBar = inject(MatSnackBar);
  auth = inject(AuthService);

  isEdit = false;
  productId: string | null = null;
  loadingProduct = false;
  saving = false;
  uploading = false;
  deletingId: string | null = null;
  uploadDisplayOrder: number | null = null;
  error = '';
  media: Media[] = [];
  allCategories: Category[] = [];
  selectedCategoryIds: string[] = [];

  form = this.fb.group({
    name: ['', Validators.required],
    description: [''],
    price: [0, [Validators.required, Validators.min(0.01)]],
    stock: [0, Validators.min(0)],
    relevanceScore: [null as number | null, [Validators.min(0), Validators.max(100)]],
  });

  ngOnInit(): void {
    this.categoryService.getAll().subscribe({ next: (cats) => { this.allCategories = cats; } });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEdit = true;
      this.productId = id;
      this.loadingProduct = true;
      this.productService.getProduct(id).subscribe({
        next: (p: Product) => {
          this.form.patchValue({
            name: p.name,
            description: p.description ?? '',
            price: p.price,
            stock: p.stock,
            relevanceScore: p.relevanceScore ?? null,
          });
          this.media = p.media ?? [];
          this.selectedCategoryIds = (p.categories ?? []).map((c) => c.id);
          this.loadingProduct = false;
        },
        error: () => {
          this.loadingProduct = false;
          this.router.navigate(['/products']);
        },
      });
    }
  }

  save(): void {
    if (this.saving || this.form.invalid) {
      return;
    }
    this.saving = true;
    this.error = '';
    const value = this.form.value;
    const dto: Record<string, unknown> = {
      name: value.name!,
      description: value.description || undefined,
      price: value.price!,
      stock: value.stock ?? 0,
      categoryIds: this.selectedCategoryIds,
    };
    if (this.isEdit && this.auth.isAdmin() && value.relevanceScore != null) {
      dto['relevanceScore'] = value.relevanceScore;
    }

    const request$ = this.isEdit && this.productId
      ? this.productService.updateProduct(this.productId, dto as Partial<Product>)
      : this.productService.createProduct(dto as Partial<Product>);

    request$.subscribe({
      next: (product: Product) => {
        this.saving = false;
        if (!this.isEdit) {
          this.snackBar.open('Product created — you can now add images', '', { duration: 3000 });
          this.router.navigate(['/products', product.id, 'edit']);
        } else {
          this.snackBar.open('Product saved', '', { duration: 2000 });
          this.router.navigate(['/products']);
        }
      },
      error: (err) => {
        this.saving = false;
        this.error = err.error?.message || 'Save failed';
      },
    });
  }

  isCategorySelected(id: string): boolean {
    return this.selectedCategoryIds.includes(id);
  }

  toggleCategory(id: string, checked: boolean): void {
    if (checked) {
      this.selectedCategoryIds = [...this.selectedCategoryIds, id];
    } else {
      this.selectedCategoryIds = this.selectedCategoryIds.filter((x) => x !== id);
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      this.uploadFile(input.files[0]);
      input.value = '';
    }
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    const file = event.dataTransfer?.files[0];
    if (file) {
      this.uploadFile(file);
    }
  }

  private nextDisplayOrder(): number {
    if (this.media.length === 0) {
      return 1;
    }
    const orders = this.media.map((m) => m.displayOrder ?? 0);
    return Math.max(...orders) + 1;
  }

  uploadFile(file: File): void {
    if (!this.productId) {
      return;
    }
    const order = this.uploadDisplayOrder != null ? this.uploadDisplayOrder : this.nextDisplayOrder();
    this.uploading = true;
    this.mediaService.uploadForProduct(file, this.productId, order).subscribe({
      next: (m: Media) => {
        this.media = [...this.media, m];
        this.uploading = false;
        this.snackBar.open('Image uploaded', '', { duration: 2000 });
      },
      error: () => {
        this.uploading = false;
        this.snackBar.open('Upload failed', '', { duration: 2000 });
      },
    });
  }

  deleteImage(m: Media): void {
    this.deletingId = m.id;
    this.mediaService.deleteMedia(m.id).subscribe({
      next: () => {
        this.media = this.media.filter((x) => x.id !== m.id);
        this.deletingId = null;
        this.snackBar.open('Image removed', '', { duration: 2000 });
      },
      error: () => {
        this.deletingId = null;
        this.snackBar.open('Remove failed', '', { duration: 2000 });
      },
    });
  }
}
