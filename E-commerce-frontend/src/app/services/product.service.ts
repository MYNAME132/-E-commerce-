import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Product, ProductSort } from '../core/models/product.model';
import { PaginatedResponse } from '../core/models/pagination.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private http = inject(HttpClient);

  getProducts(page = 1, limit = 20, q?: string, sort?: ProductSort, categoryId?: string): Observable<PaginatedResponse<Product>> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (q && q.trim()) {
      params = params.set('q', q.trim());
    }
    if (sort) {
      params = params.set('sort', sort);
    }
    if (categoryId) {
      params = params.set('categoryId', categoryId);
    }
    return this.http.get<PaginatedResponse<Product>>(`${environment.apiUrl}/products`, { params });
  }

  getProduct(id: string): Observable<Product> {
    return this.http.get<Product>(`${environment.apiUrl}/products/${id}`);
  }

  createProduct(dto: Partial<Product>): Observable<Product> {
    return this.http.post<Product>(`${environment.apiUrl}/products`, dto);
  }

  updateProduct(id: string, dto: Partial<Product>): Observable<Product> {
    return this.http.patch<Product>(`${environment.apiUrl}/products/${id}`, dto);
  }

  deleteProduct(id: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/products/${id}`);
  }
}
