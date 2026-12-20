import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';

export interface User {
  id: string;
  email: string;
}

/**
 * All auth calls rely on httpOnly cookies (sent automatically via
 * withCredentials()). The frontend never sees, stores, or sends tokens.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private api = environment.apiUrl;

  currentUser$ = new BehaviorSubject<User | null>(null);

  login(email: string, password: string): Observable<{ user: User }> {
    return this.http
      .post<{ user: User }>(`${this.api}/auth/login`, { email, password })
      .pipe(tap((res) => this.currentUser$.next(res.user)));
  }

  /** Exchanges the refresh_token cookie for a fresh token pair (rotation). */
  refresh(): Observable<{ ok: boolean }> {
    return this.http.post<{ ok: boolean }>(`${this.api}/auth/refresh`, {});
  }

  logout(): Observable<{ ok: boolean }> {
    return this.http
      .post<{ ok: boolean }>(`${this.api}/auth/logout`, {})
      .pipe(tap({ complete: () => this.currentUser$.next(null) }));
  }

  me(): Observable<{ user: User }> {
    return this.http
      .get<{ user: User }>(`${this.api}/auth/me`)
      .pipe(tap((res) => this.currentUser$.next(res.user)));
  }

  getDashboard(): Observable<unknown> {
    return this.http.get(`${this.api}/api/dashboard`);
  }

  clearSession(): void {
    this.currentUser$.next(null);
  }
}
