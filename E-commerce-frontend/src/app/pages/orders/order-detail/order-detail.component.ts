import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe, SlicePipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { MatDividerModule } from '@angular/material/divider';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { OrderService } from '../../../services/order.service';
import { Order } from '../../../core/models/order.model';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    SlicePipe,
    MatCardModule,
    MatTableModule,
    MatDividerModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    MatIconModule,
  ],
  template: `
    @if (loading) {
      <div class="spinner-center"><mat-spinner /></div>
    } @else if (order) {
      <div class="breadcrumb">
        <a routerLink="/orders">My Orders</a>
        <mat-icon>chevron_right</mat-icon>
        <span>{{ order.id | slice:0:8 }}…</span>
      </div>

      <mat-card class="order-card">
        <mat-card-header>
          <mat-card-title>Order Details</mat-card-title>
          <mat-card-subtitle>Placed on {{ order.createdAt | date:'medium' }}</mat-card-subtitle>
        </mat-card-header>
        <mat-card-content>
          <div class="meta-row">
            <div>
              <span class="label">Status</span>
              <mat-chip [class]="'status-' + order.status">{{ order.status }}</mat-chip>
            </div>
            <div>
              <span class="label">Order ID</span>
              <code>{{ order.id }}</code>
            </div>
          </div>

          <mat-divider class="divider" />

          <table mat-table [dataSource]="order.items" class="full-width-table">
            <ng-container matColumnDef="product">
              <th mat-header-cell *matHeaderCellDef>Product</th>
              <td mat-cell *matCellDef="let item">{{ item.product?.name ?? item.productId }}</td>
            </ng-container>
            <ng-container matColumnDef="unitPrice">
              <th mat-header-cell *matHeaderCellDef>Unit Price</th>
              <td mat-cell *matCellDef="let item">{{ item.unitPrice | currency }}</td>
            </ng-container>
            <ng-container matColumnDef="quantity">
              <th mat-header-cell *matHeaderCellDef>Qty</th>
              <td mat-cell *matCellDef="let item">{{ item.quantity }}</td>
            </ng-container>
            <ng-container matColumnDef="total">
              <th mat-header-cell *matHeaderCellDef>Line Total</th>
              <td mat-cell *matCellDef="let item">{{ item.unitPrice * item.quantity | currency }}</td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let row; columns: columns;"></tr>
          </table>

          <mat-divider class="divider" />
          <div class="total-row">
            <strong>Total</strong>
            <strong>{{ order.totalPrice | currency }}</strong>
          </div>
        </mat-card-content>
      </mat-card>
    }
  `,
  styles: [`
    .spinner-center { display: flex; justify-content: center; padding: 48px; }
    .breadcrumb { display: flex; align-items: center; gap: 4px; margin-bottom: 24px; font-size: 14px; color: #666; }
    .breadcrumb a { color: inherit; text-decoration: none; }
    .breadcrumb a:hover { text-decoration: underline; }
    .breadcrumb mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .order-card { margin-bottom: 24px; }
    .meta-row { display: flex; gap: 32px; flex-wrap: wrap; padding: 8px 0; }
    .label { display: block; font-size: 12px; color: #888; margin-bottom: 4px; }
    code { font-size: 12px; background: #f5f5f5; padding: 2px 6px; border-radius: 4px; }
    .divider { margin: 16px 0; }
    .full-width-table { width: 100%; }
    .total-row { display: flex; justify-content: space-between; padding: 8px 0; font-size: 16px; }
  `],
})
export class OrderDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private orderService = inject(OrderService);

  order: Order | null = null;
  loading = true;
  columns = ['product', 'unitPrice', 'quantity', 'total'];

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.orderService.getOrder(id).subscribe({
      next: (o) => { this.order = o; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }
}
