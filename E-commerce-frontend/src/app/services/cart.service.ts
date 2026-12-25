import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { CartItem } from '../core/models/pagination.model';
import { Product } from '../core/models/product.model';
import { Order } from '../core/models/order.model';
import { OrderService } from './order.service';

@Injectable({ providedIn: 'root' })
export class CartService {
  private orderService = inject(OrderService);

  readonly items = signal<CartItem[]>([]);
  readonly total = computed(() =>
    this.items().reduce((sum, i) => sum + i.product.price * i.quantity, 0),
  );
  readonly count = computed(() =>
    this.items().reduce((sum, i) => sum + i.quantity, 0),
  );

  addItem(product: Product): void {
    const current = this.items();
    const existing = current.find((i) => i.product.id === product.id);
    if (existing) {
      this.items.set(current.map((i) =>
        i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i,
      ));
    } else {
      this.items.set([...current, { product, quantity: 1 }]);
    }
  }

  removeItem(productId: string): void {
    this.items.set(this.items().filter((i) => i.product.id !== productId));
  }

  updateQuantity(productId: string, quantity: number): void {
    if (quantity <= 0) {
      this.removeItem(productId);
      return;
    }
    this.items.set(this.items().map((i) =>
      i.product.id === productId ? { ...i, quantity } : i,
    ));
  }

  clear(): void {
    this.items.set([]);
  }

  checkout(): Observable<Order> {
    const orderItems = this.items().map((i) => ({
      productId: i.product.id,
      quantity: i.quantity,
    }));
    return this.orderService.createOrder(orderItems).pipe(
      tap(() => this.clear()),
    );
  }
}
