import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Category } from '../core/models/category.model';

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private http = inject(HttpClient);

  getAll(): Observable<Category[]> {
    return this.http.get<Category[]>(`${environment.apiUrl}/categories`);
  }

  create(dto: { name: string; description?: string }): Observable<Category> {
    return this.http.post<Category>(`${environment.apiUrl}/categories`, dto);
  }

  update(id: string, dto: { name?: string; description?: string }): Observable<Category> {
    return this.http.patch<Category>(`${environment.apiUrl}/categories/${id}`, dto);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/categories/${id}`);
  }
}
