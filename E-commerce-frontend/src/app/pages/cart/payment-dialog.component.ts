import { Component, OnDestroy, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, interval } from 'rxjs';
import { switchMap, take, takeUntil } from 'rxjs/operators';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { CartItem } from '../../core/models/pagination.model';
import { Order } from '../../core/models/order.model';
import { CartService } from '../../services/cart.service';
import { PaymentService } from '../../services/payment.service';

type DialogState = 'form' | 'processing' | 'success' | 'error';

export interface PaymentDialogData {
  items: CartItem[];
  total: number;
}

export interface PaymentDialogResult {
  orderId: string;
}

@Component({
  selector: 'app-payment-dialog',
  standalone: true,
  imports: [
    CurrencyPipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
  ],
  template: `
    @if (state === 'form') {
      <h2 mat-dialog-title>Payment</h2>
      <mat-dialog-content>
        <div class="summary">
          <p class="summary-label">Order Summary</p>
          @for (item of data.items; track item.product.id) {
            <div class="summary-row">
              <span>{{ item.product.name }} × {{ item.quantity }}</span>
              <span>{{ item.product.price * item.quantity | currency }}</span>
            </div>
          }
          <div class="summary-row total-row">
            <strong>Total</strong>
            <strong>{{ data.total | currency }}</strong>
          </div>
        </div>

        <p class="card-label">Card Details</p>
        <form [formGroup]="cardForm" class="card-form">
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Card Number</mat-label>
            <input matInput formControlName="cardNumber" placeholder="1234 5678 9012 3456" maxlength="19" />
            <mat-error>Required</mat-error>
          </mat-form-field>
          <div class="card-row">
            <mat-form-field appearance="outline" class="half-width">
              <mat-label>Expiry Date</mat-label>
              <input matInput formControlName="expiry" placeholder="MM/YY" maxlength="5" />
              <mat-error>Required</mat-error>
            </mat-form-field>
            <mat-form-field appearance="outline" class="half-width">
              <mat-label>CVV</mat-label>
              <input matInput formControlName="cvv" placeholder="123" maxlength="4" type="password" />
              <mat-error>Required</mat-error>
            </mat-form-field>
          </div>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Cardholder Name</mat-label>
            <input matInput formControlName="cardName" placeholder="John Smith" />
            <mat-error>Required</mat-error>
          </mat-form-field>
        </form>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button mat-dialog-close>Cancel</button>
        <button
          mat-raised-button
          color="primary"
          [disabled]="cardForm.invalid"
          (click)="pay()"
        >
          Pay {{ data.total | currency }}
        </button>
      </mat-dialog-actions>
    }

    @if (state === 'processing') {
      <mat-dialog-content class="state-content">
        <mat-spinner diameter="56" />
        <p class="state-text">Processing payment…</p>
        <p class="state-subtext">Please wait, do not close this window.</p>
      </mat-dialog-content>
    }

    @if (state === 'success') {
      <mat-dialog-content class="state-content">
        <mat-icon class="icon-success">check_circle</mat-icon>
        <p class="state-text">Payment successful!</p>
        <p class="state-subtext">Your order has been confirmed.</p>
      </mat-dialog-content>
      <mat-dialog-actions align="center">
        <button mat-raised-button color="primary" (click)="viewOrder()">View Order</button>
      </mat-dialog-actions>
    }

    @if (state === 'error') {
      <mat-dialog-content class="state-content">
        <mat-icon class="icon-error">error</mat-icon>
        <p class="state-text">Payment failed</p>
        <p class="state-subtext">{{ errorMessage }}</p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button mat-dialog-close>Close</button>
        <button mat-raised-button color="primary" (click)="retry()">Try Again</button>
      </mat-dialog-actions>
    }
  `,
  styles: [`
    .summary {
      border: 1px solid #e0e0e0;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 20px;
    }
    .summary-label {
      font-weight: 600;
      margin: 0 0 8px;
      color: #555;
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      font-size: 14px;
    }
    .total-row {
      border-top: 1px solid #e0e0e0;
      margin-top: 8px;
      padding-top: 8px;
      font-size: 15px;
    }
    .card-label {
      font-weight: 600;
      margin: 0 0 12px;
      color: #555;
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .card-form {
      display: flex;
      flex-direction: column;
      min-width: 340px;
    }
    .full-width { width: 100%; }
    .card-row {
      display: flex;
      gap: 12px;
    }
    .half-width { flex: 1; }
    .state-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 32px 24px !important;
      min-width: 300px;
    }
    .state-text {
      font-size: 18px;
      font-weight: 500;
      margin: 16px 0 4px;
    }
    .state-subtext {
      font-size: 14px;
      color: #666;
      margin: 0;
      text-align: center;
    }
    .icon-success {
      font-size: 64px;
      width: 64px;
      height: 64px;
      color: #4caf50;
    }
    .icon-error {
      font-size: 64px;
      width: 64px;
      height: 64px;
      color: #f44336;
    }
  `],
})
export class PaymentDialogComponent implements OnDestroy {
  private fb = inject(FormBuilder);
  private dialogRef = inject(MatDialogRef<PaymentDialogComponent>);
  private cartService = inject(CartService);
  private paymentService = inject(PaymentService);
  data: PaymentDialogData = inject(MAT_DIALOG_DATA);

  private destroy$ = new Subject<void>();

  state: DialogState = 'form';
  errorMessage = 'Something went wrong. Please try again.';
  private orderId: string | null = null;

  cardForm = this.fb.group({
    cardNumber: ['', Validators.required],
    expiry: ['', Validators.required],
    cvv: ['', Validators.required],
    cardName: ['', Validators.required],
  });

  pay(): void {
    if (this.cardForm.invalid) {
      return;
    }

    this.state = 'processing';
    this.dialogRef.disableClose = true;

    this.cartService.checkout().subscribe({
      next: (order: Order) => {
        this.orderId = order.id;
        this.pollPaymentStatus(order.id);
      },
      error: (err: { error?: { message?: string } }) => {
        this.state = 'error';
        this.dialogRef.disableClose = false;
        this.errorMessage = err.error?.message ?? 'Failed to place order. Please try again.';
      },
    });
  }

  private pollPaymentStatus(orderId: string): void {
    interval(2000).pipe(
      take(15),
      takeUntil(this.destroy$),
      switchMap(() => this.paymentService.getMyPayments(1, 20)),
    ).subscribe({
      next: (response) => {
        const tx = response.items.find((t) => t.orderId === orderId);

        if (!tx) {
          return;
        }

        if (tx.status === 'payment_completed') {
          this.state = 'success';
          this.destroy$.next();
        } else if (tx.status === 'payment_failed') {
          this.state = 'error';
          this.dialogRef.disableClose = false;
          this.errorMessage = tx.failureReason ?? 'Payment was declined. Please try again.';
          this.destroy$.next();
        }
      },
      error: () => {
        this.state = 'error';
        this.dialogRef.disableClose = false;
        this.errorMessage = 'Could not verify payment status. Please check your orders.';
      },
      complete: () => {
        if (this.state === 'processing') {
          this.state = 'error';
          this.dialogRef.disableClose = false;
          this.errorMessage = 'Payment timed out. Please check your orders.';
        }
      },
    });
  }

  viewOrder(): void {
    this.dialogRef.close({ orderId: this.orderId } as PaymentDialogResult);
  }

  retry(): void {
    this.state = 'form';
    this.dialogRef.disableClose = false;
    this.errorMessage = 'Something went wrong. Please try again.';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
