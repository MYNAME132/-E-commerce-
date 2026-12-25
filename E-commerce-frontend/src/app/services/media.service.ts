import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Media } from '../core/models/product.model';

@Injectable({ providedIn: 'root' })
export class MediaService {
  private http = inject(HttpClient);

  uploadForProduct(file: File, productId: string, displayOrder?: number): Observable<Media> {
    const form = new FormData();
    form.append('file', file);
    form.append('productId', productId);
    if (displayOrder != null) {
      form.append('displayOrder', String(displayOrder));
    }
    return this.http.post<Media>(`${environment.apiUrl}/media`, form);
  }

  getProductMedia(productId: string): Observable<Media[]> {
    return this.http.get<Media[]>(`${environment.apiUrl}/media/product/${productId}`);
  }

  deleteMedia(id: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/media/${id}`);
  }
}
