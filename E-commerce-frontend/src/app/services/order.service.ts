import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Order, OrderStatus } from '../core/models/order.model';
import { PaginatedResponse } from '../core/models/pagination.model';

export interface CreateOrderItemDto {
  productId: string;
  quantity: number;
}

@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);

  createOrder(items: CreateOrderItemDto[]): Observable<Order> {
    return this.http.post<Order>(`${environment.apiUrl}/orders`, { items });
  }

  getOrders(page = 1, limit = 20): Observable<PaginatedResponse<Order>> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<PaginatedResponse<Order>>(`${environment.apiUrl}/orders`, { params });
  }

  getOrder(id: string): Observable<Order> {
    return this.http.get<Order>(`${environment.apiUrl}/orders/${id}`);
  }

  updateOrderStatus(id: string, status: OrderStatus): Observable<Order> {
    return this.http.patch<Order>(`${environment.apiUrl}/orders/${id}/status`, { status });
  }
}
