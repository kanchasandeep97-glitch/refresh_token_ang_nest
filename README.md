# Refresh Token — Angular + NestJS

A full refresh-token auth flow with a **2-page Angular frontend** (Login +
Dashboard) and a **NestJS backend**. Tokens are sent **only as httpOnly
cookies** — never in `Authorization` headers, response bodies, or JavaScript.

## How it works

```
Login ──► POST /auth/login ──► backend sets two httpOnly cookies:
                                access_token  (15 min, path=/)
                                refresh_token (7 days,  path=/auth)

Every API call ──► browser sends access_token cookie automatically
                   (Angular uses withCredentials())

Access token expired (401) ──► interceptor calls POST /auth/refresh
                               (refresh_token cookie) ──► backend ROTATES
                               the refresh token and sets a fresh pair
                               ──► original request is retried

Logout ──► POST /auth/logout ──► session revoked + cookies cleared
```

### Security properties

- **httpOnly cookies only** — JS cannot read the tokens (XSS-safe).
- **No Authorization headers** — the backend reads tokens from cookies only.
- **Refresh-token rotation** — every refresh issues a new token and
  invalidates the old one.
- **Reuse detection** — replaying an already-rotated refresh token revokes
  *all* sessions for that user (possible token theft).
- **Hashed storage** — only SHA-256 hashes of refresh tokens are stored.
- **Scoped refresh cookie** — `refresh_token` has `path=/auth`, so it is only
  sent to the refresh/logout endpoints, not to every API call.
- **CORS with credentials** — `origin` + `credentials: true` on the backend.

## Project layout

```
backend/                 NestJS API (port 3000)
  src/auth/              login / refresh / logout / me, JWT strategies, guards
  src/dashboard/         demo protected endpoint (/api/dashboard)
frontend/                Angular app (port 4200)
  src/app/pages/login/       Page 1 — login form
  src/app/pages/dashboard/   Page 2 — protected dashboard
  src/app/core/              AuthService, refresh interceptor, route guard
```

## Run it

```bash
# 1) Backend
cd backend
cp .env.example .env        # change the secrets before deploying
npm install
npm run start:dev           # http://localhost:3000

# 2) Frontend (new terminal)
cd frontend
npm install
npm start                   # http://localhost:4200
```

Open http://localhost:4200 and sign in with the demo account:

- **Email:** `demo@example.com`
- **Password:** `password123`

## Try the refresh flow

1. Sign in, then open DevTools → Application → Cookies. You will see
   `access_token` and `refresh_token` (both HttpOnly — no JS access).
2. To test silent refresh without waiting 15 minutes, delete the
   `access_token` cookie in DevTools, then reload the dashboard.
   The interceptor calls `/auth/refresh` and the page loads normally.
3. Click **Logout** — the refresh session is revoked and both cookies are
   cleared. Replaying an old refresh token afterwards is rejected.

## API

| Method | Endpoint        | Auth (cookie)   | Description                              |
|--------|-----------------|-----------------|------------------------------------------|
| POST   | `/auth/login`   | —               | Sets both cookies, returns user info     |
| POST   | `/auth/refresh` | `refresh_token` | Rotates tokens, sets fresh cookies       |
| POST   | `/auth/logout`  | `refresh_token` | Revokes session, clears cookies          |
| GET    | `/auth/me`      | `access_token`  | Returns current user                     |
| GET    | `/api/dashboard`| `access_token`  | Demo protected data                      |

## Configuration (backend `.env`)

| Variable               | Default              | Meaning                          |
|------------------------|----------------------|----------------------------------|
| `JWT_ACCESS_SECRET`    | dev secret           | Signing key for access tokens    |
| `JWT_REFRESH_SECRET`   | dev secret           | Signing key for refresh tokens   |
| `JWT_ACCESS_EXPIRES_IN`| `15m`                | Access token lifetime            |
| `JWT_REFRESH_EXPIRES_IN`| `7d`                | Refresh token lifetime           |
| `FRONTEND_URL`         | `http://localhost:4200` | CORS origin (with credentials) |
| `COOKIE_SECURE`        | `false`              | Set `true` in production (HTTPS) |
| `COOKIE_SAME_SITE`     | `lax`                | Cookie SameSite mode             |

## Production notes

- Replace the in-memory user store and `RefreshTokenStore` with a database
  (the store interface is designed for that swap).
- Set `COOKIE_SECURE=true` and serve over HTTPS.
- Use strong random secrets for `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`.
