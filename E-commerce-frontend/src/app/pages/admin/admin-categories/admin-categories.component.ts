import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { CategoryService } from '../../../services/category.service';
import { Category } from '../../../core/models/category.model';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [
    FormsModule,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatDividerModule,
    MatSnackBarModule,
  ],
  template: `
    <h1 class="page-title">Categories</h1>

    <div class="layout">
      <!-- Create / Edit form -->
      <mat-card class="form-card">
        <mat-card-header>
          <mat-card-title>{{ editingId ? 'Edit Category' : 'New Category' }}</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Name</mat-label>
            <input matInput [(ngModel)]="formName" placeholder="e.g. Electronics" />
          </mat-form-field>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Description (optional)</mat-label>
            <textarea matInput [(ngModel)]="formDesc" rows="3"></textarea>
          </mat-form-field>
          @if (formError) {
            <p class="error-text">{{ formError }}</p>
          }
        </mat-card-content>
        <mat-card-actions align="end">
          @if (editingId) {
            <button mat-button (click)="cancelEdit()">Cancel</button>
          }
          <button mat-raised-button color="primary" [disabled]="saving || !formName.trim()" (click)="save()">
            @if (saving) { <mat-spinner diameter="18" /> } @else { {{ editingId ? 'Save Changes' : 'Create' }} }
          </button>
        </mat-card-actions>
      </mat-card>

      <!-- List -->
      <mat-card class="list-card">
        <mat-card-header>
          <mat-card-title>All Categories</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          @if (loading) {
            <div class="spinner-center"><mat-spinner /></div>
          } @else if (categories.length === 0) {
            <p class="empty-text">No categories yet.</p>
          } @else {
            @for (cat of categories; track cat.id; let last = $last) {
              <div class="cat-row">
                <div class="cat-info">
                  <span class="cat-name">{{ cat.name }}</span>
                  @if (cat.description) {
                    <span class="cat-desc">{{ cat.description }}</span>
                  }
                  <span class="cat-updated">Updated {{ cat.updatedAt | date:'MMM d, y, h:mm a' }}</span>
                </div>
                <div class="cat-actions">
                  <button mat-icon-button color="primary" (click)="startEdit(cat)" title="Edit">
                    <mat-icon>edit</mat-icon>
                  </button>
                  <button mat-icon-button color="warn" (click)="remove(cat)" title="Delete">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              </div>
              @if (!last) { <mat-divider /> }
            }
          }
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .page-title { margin: 0 0 24px; }
    .layout { display: grid; grid-template-columns: 380px 1fr; gap: 24px; align-items: start; }
    @media (max-width: 768px) { .layout { grid-template-columns: 1fr; } }
    .full-width { width: 100%; margin-bottom: 12px; display: block; }
    .error-text { color: #f44336; font-size: 14px; }
    .spinner-center { display: flex; justify-content: center; padding: 32px; }
    .empty-text { color: #9e9e9e; text-align: center; padding: 24px 0; }
    .cat-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; }
    .cat-info { display: flex; flex-direction: column; gap: 2px; }
    .cat-name { font-weight: 500; }
    .cat-desc { font-size: 13px; color: #757575; }
    .cat-updated { font-size: 11px; color: #bdbdbd; }
    .cat-actions { display: flex; gap: 4px; }
  `],
})
export class AdminCategoriesComponent implements OnInit {
  private categoryService = inject(CategoryService);
  private snackBar = inject(MatSnackBar);

  categories: Category[] = [];
  loading = true;
  saving = false;
  formName = '';
  formDesc = '';
  formError = '';
  editingId: string | null = null;

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading = true;
    this.categoryService.getAll().subscribe({
      next: (cats) => { this.categories = cats; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  startEdit(cat: Category): void {
    this.editingId = cat.id;
    this.formName = cat.name;
    this.formDesc = cat.description ?? '';
    this.formError = '';
  }

  cancelEdit(): void {
    this.editingId = null;
    this.formName = '';
    this.formDesc = '';
    this.formError = '';
  }

  save(): void {
    if (this.saving || !this.formName.trim()) {
      return;
    }
    this.saving = true;
    this.formError = '';
    const dto = { name: this.formName.trim(), description: this.formDesc.trim() || undefined };

    const request$ = this.editingId
      ? this.categoryService.update(this.editingId, dto)
      : this.categoryService.create(dto);

    request$.subscribe({
      next: () => {
        this.saving = false;
        this.snackBar.open(this.editingId ? 'Category updated' : 'Category created', '', { duration: 2000 });
        this.cancelEdit();
        this.loadCategories();
      },
      error: (err) => {
        this.saving = false;
        this.formError = err.error?.message || 'Save failed';
      },
    });
  }

  remove(cat: Category): void {
    if (!confirm(`Delete category "${cat.name}"? This will not delete any products.`)) {
      return;
    }
    this.categoryService.remove(cat.id).subscribe({
      next: () => {
        this.snackBar.open('Category deleted', '', { duration: 2000 });
        this.loadCategories();
      },
      error: () => this.snackBar.open('Delete failed', '', { duration: 2000 }),
    });
  }
}
