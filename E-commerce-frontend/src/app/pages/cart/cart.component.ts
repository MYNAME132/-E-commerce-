import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CurrencyPipe } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatCardModule } from '@angular/material/card';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { CartService } from '../../services/cart.service';
import { PaymentDialogComponent, PaymentDialogResult } from './payment-dialog.component';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    MatListModule,
    MatButtonModule,
    MatIconModule,
    MatDividerModule,
    MatCardModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatDialogModule,
  ],
  template: `
    <h1 class="page-title">Your Cart</h1>

    @if (cart.items().length === 0) {
      <div class="empty-cart">
        <mat-icon class="empty-icon">shopping_cart</mat-icon>
        <p>Your cart is empty</p>
        <a mat-raised-button color="primary" routerLink="/products">Browse Products</a>
      </div>
    } @else {
      <div class="cart-layout">
        <div class="cart-items">
          <mat-list>
            @for (item of cart.items(); track item.product.id) {
              <mat-list-item class="cart-item">
                <div class="item-info">
                  <span class="item-name">{{ item.product.name }}</span>
                  <span class="item-price">{{ item.product.price | currency }} each</span>
                </div>
                <div class="item-controls">
                  <button mat-icon-button (click)="cart.updateQuantity(item.product.id, item.quantity - 1)">
                    <mat-icon>remove</mat-icon>
                  </button>
                  <span class="qty">{{ item.quantity }}</span>
                  <button
                    mat-icon-button
                    (click)="cart.updateQuantity(item.product.id, item.quantity + 1)"
                    [disabled]="item.quantity >= item.product.stock"
                  >
                    <mat-icon>add</mat-icon>
                  </button>
                  <span class="line-total">{{ item.product.price * item.quantity | currency }}</span>
                  <button mat-icon-button color="warn" (click)="cart.removeItem(item.product.id)">
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              </mat-list-item>
              <mat-divider />
            }
          </mat-list>
        </div>

        <mat-card class="summary-card">
          <mat-card-header>
            <mat-card-title>Order Summary</mat-card-title>
          </mat-card-header>
          <mat-card-content>
            <div class="summary-row">
              <span>Items ({{ cart.count() }})</span>
              <span>{{ cart.total() | currency }}</span>
            </div>
            <mat-divider class="divider" />
            <div class="summary-row total-row">
              <strong>Total</strong>
              <strong>{{ cart.total() | currency }}</strong>
            </div>
          </mat-card-content>
          <mat-card-actions>
            <button
              mat-raised-button
              color="primary"
              class="checkout-btn"
              (click)="placeOrder()"
            >
              Place Order
            </button>
            <a mat-button routerLink="/products">Continue Shopping</a>
          </mat-card-actions>
        </mat-card>
      </div>
    }
  `,
  styles: [`
    .page-title { margin-bottom: 24px; }
    .empty-cart { display: flex; flex-direction: column; align-items: center; padding: 64px 0; gap: 16px; }
    .empty-icon { font-size: 72px; width: 72px; height: 72px; color: #bdbdbd; }
    .cart-layout { display: grid; grid-template-columns: 1fr 320px; gap: 24px; align-items: start; }
    @media (max-width: 768px) { .cart-layout { grid-template-columns: 1fr; } }
    .cart-item { height: auto !important; padding: 12px 0 !important; }
    .item-info { display: flex; flex-direction: column; gap: 2px; flex: 1; }
    .item-name { font-weight: 500; }
    .item-price { font-size: 13px; color: #666; }
    .item-controls { display: flex; align-items: center; gap: 4px; }
    .qty { min-width: 24px; text-align: center; font-weight: 500; }
    .line-total { min-width: 72px; text-align: right; font-weight: 500; }
    .summary-row { display: flex; justify-content: space-between; padding: 8px 0; }
    .total-row { font-size: 16px; }
    .divider { margin: 8px 0; }
    .checkout-btn { width: 100%; margin-bottom: 8px; }
  `],
})
export class CartComponent {
  cart = inject(CartService);
  private router = inject(Router);
  private dialog = inject(MatDialog);

  placeOrder(): void {
    const ref = this.dialog.open(PaymentDialogComponent, {
      data: { items: this.cart.items(), total: this.cart.total() },
      width: '480px',
      disableClose: false,
    });

    ref.afterClosed().subscribe((result: PaymentDialogResult | undefined) => {
      if (result?.orderId) {
        this.router.navigate(['/orders', result.orderId]);
      }
    });
  }
}
