import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import {
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    // The interceptor sets withCredentials on every request so cookies are sent.
    // No Authorization header is ever set; tokens live only in httpOnly cookies.
    provideHttpClient(
      withInterceptors([authInterceptor]),
    ),
  ],
};
