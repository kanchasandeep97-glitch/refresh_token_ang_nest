import {
  HttpErrorResponse,
  HttpInterceptorFn,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  Subject,
  catchError,
  switchMap,
  throwError,
} from 'rxjs';
import { AuthService } from './auth.service';

let isRefreshing = false;
let refreshSubject: Subject<void> | null = null;

/**
 * Silent refresh interceptor:
 *  - On a 401, calls POST /auth/refresh once (using the refresh_token cookie),
 *    then retries the original request with the new access_token cookie.
 *  - Concurrent 401s wait for the single in-flight refresh instead of
 *    triggering multiple refreshes.
 *  - If refresh fails, the session is cleared and the user goes to /login.
 */
export const authInterceptor: HttpInterceptorFn = (incoming, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Send cookies on every request (cross-origin dev setup). No headers are added.
  const req = incoming.clone({ withCredentials: true });

  // Never intercept the auth endpoints themselves.
  if (
    req.url.includes('/auth/login') ||
    req.url.includes('/auth/refresh') ||
    req.url.includes('/auth/logout')
  ) {
    return next(req);
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status !== 401) return throwError(() => error);

      // Another request is already refreshing — wait for it, then retry.
      if (isRefreshing && refreshSubject) {
        return refreshSubject
          .asObservable()
          .pipe(switchMap(() => next(req)));
      }

      isRefreshing = true;
      refreshSubject = new Subject<void>();

      return auth.refresh().pipe(
        switchMap(() => {
          isRefreshing = false;
          refreshSubject?.next();
          refreshSubject?.complete();
          return next(req);
        }),
        catchError((refreshErr) => {
          isRefreshing = false;
          refreshSubject?.error(refreshErr);
          auth.clearSession();
          router.navigate(['/login']);
          return throwError(() => refreshErr);
        }),
      );
    }),
  );
};
