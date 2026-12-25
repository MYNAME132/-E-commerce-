import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../services/auth.service';

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  let headers = req.headers.set('X-Public-Key', environment.publicKey);

  const token = authService.accessToken();
  if (token) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }

  return next(req.clone({ headers })).pipe(
    map((event) => {
      if (event instanceof HttpResponse && event.body) {
        const body = event.body as Record<string, unknown>;
        if (body['success'] === true) {
          return event.clone({ body: body['data'] });
        }
      }
      return event;
    }),
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401) {
        authService.clearSession();
        router.navigate(['/login']);
      }
      return throwError(() => err);
    }),
  );
};
