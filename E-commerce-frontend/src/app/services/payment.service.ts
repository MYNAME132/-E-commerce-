import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { PaymentTransaction } from '../core/models/payment.model';
import { PaginatedResponse } from '../core/models/pagination.model';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private http = inject(HttpClient);

  getMyPayments(page = 1, limit = 20): Observable<PaginatedResponse<PaymentTransaction>> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<PaginatedResponse<PaymentTransaction>>(`${environment.apiUrl}/payments`, { params });
  }
}
