import { Component, OnInit, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CurrencyPipe, DatePipe, SlicePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatChipsModule } from '@angular/material/chips';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { OrderService } from '../../../services/order.service';
import { Order, OrderStatus, ORDER_STATUSES } from '../../../core/models/order.model';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    DatePipe,
    SlicePipe,
    FormsModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatChipsModule,
    MatSelectModule,
    MatFormFieldModule,
    MatSnackBarModule,
  ],
  template: `
    <h1 class="page-title">All Orders</h1>

    @if (loading) {
      <div class="spinner-center"><mat-spinner /></div>
    } @else {
      <table mat-table [dataSource]="orders" class="full-width-table">
        <ng-container matColumnDef="id">
          <th mat-header-cell *matHeaderCellDef>Order ID</th>
          <td mat-cell *matCellDef="let o">{{ o.id | slice:0:8 }}…</td>
        </ng-container>
        <ng-container matColumnDef="date">
          <th mat-header-cell *matHeaderCellDef>Date</th>
          <td mat-cell *matCellDef="let o">{{ o.createdAt | date:'mediumDate' }}</td>
        </ng-container>
        <ng-container matColumnDef="status">
          <th mat-header-cell *matHeaderCellDef>Status</th>
          <td mat-cell *matCellDef="let o">
            <mat-form-field appearance="outline" class="status-field">
              <mat-select [(ngModel)]="o.status" (ngModelChange)="updateStatus(o, $event)">
                @for (s of statuses; track s) {
                  <mat-option [value]="s">{{ s }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </td>
        </ng-container>
        <ng-container matColumnDef="total">
          <th mat-header-cell *matHeaderCellDef>Total</th>
          <td mat-cell *matCellDef="let o">{{ o.totalPrice | currency }}</td>
        </ng-container>
        <ng-container matColumnDef="actions">
          <th mat-header-cell *matHeaderCellDef></th>
          <td mat-cell *matCellDef="let o">
            <a mat-button color="primary" [routerLink]="['/orders', o.id]">View</a>
          </td>
        </ng-container>
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let row; columns: columns;"></tr>
      </table>

      @if (total > pageSize) {
        <mat-paginator [length]="total" [pageSize]="pageSize" [pageIndex]="pageIndex" (page)="onPage($event)" />
      }
    }
  `,
  styles: [`
    .page-title { margin-bottom: 24px; }
    .spinner-center { display: flex; justify-content: center; padding: 48px; }
    .full-width-table { width: 100%; }
    .status-field { font-size: 13px; }
    ::ng-deep .status-field .mat-mdc-form-field-subscript-wrapper { display: none; }
  `],
})
export class AdminOrdersComponent implements OnInit {
  private orderService = inject(OrderService);
  private snackBar = inject(MatSnackBar);

  orders: Order[] = [];
  total = 0;
  pageIndex = 0;
  pageSize = 20;
  loading = true;
  columns = ['id', 'date', 'status', 'total', 'actions'];
  statuses = ORDER_STATUSES;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.orderService.getOrders(this.pageIndex + 1, this.pageSize).subscribe({
      next: (res) => { this.orders = res.items; this.total = res.total; this.loading = false; },
      error: () => { this.loading = false; },
    });
  }

  onPage(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.load();
  }

  updateStatus(order: Order, status: OrderStatus): void {
    this.orderService.updateOrderStatus(order.id, status).subscribe({
      next: () => this.snackBar.open('Status updated', '', { duration: 2000 }),
      error: () => { this.snackBar.open('Update failed', '', { duration: 2000 }); this.load(); },
    });
  }
}
