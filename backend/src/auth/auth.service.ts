import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hashSync, compare } from 'bcryptjs';
import * as crypto from 'crypto';
import { RefreshTokenStore } from './refresh-token.store';

export interface AuthUser {
  id: string;
  email: string;
  passwordHash: string;
}

@Injectable()
export class AuthService {
  // Demo user store. In production, replace with a real database.
  private users: AuthUser[] = [];

  constructor(
    private jwt: JwtService,
    private store: RefreshTokenStore,
  ) {
    this.users.push({
      id: '1',
      email: 'demo@example.com',
      passwordHash: hashSync('password123', 10),
    });
  }

  async validateUser(email: string, password: string): Promise<AuthUser> {
    const user = this.users.find((u) => u.email === email);
    if (!user) throw new UnauthorizedException('Invalid credentials');
    const ok = await compare(password, user.passwordHash);
    if (!ok) throw new UnauthorizedException('Invalid credentials');
    return user;
  }

  findById(id: string): AuthUser | undefined {
    return this.users.find((u) => u.id === id);
  }

  /** Issues a fresh access + refresh token pair and stores the refresh session. */
  createTokens(user: AuthUser) {
    const accessToken = this.signAccessToken(user);
    const refreshJti = crypto.randomUUID();
    const refreshToken = this.signRefreshToken(user.id, refreshJti);
    this.store.create(refreshJti, user.id, refreshToken, this.refreshExpiry());
    return { accessToken, refreshToken };
  }

  /**
   * Rotates the refresh token: validates the presented token against the
   * store, issues a new pair, and invalidates the old refresh token.
   * Reuse of an old token revokes every session for the user.
   */
  rotateRefreshForUser(userId: string, oldJti: string, oldToken: string) {
    const user = this.findById(userId);
    if (!user) throw new UnauthorizedException('User not found');

    const newRefreshJti = crypto.randomUUID();
    const accessToken = this.signAccessToken(user);
    const refreshToken = this.signRefreshToken(user.id, newRefreshJti);

    const result = this.store.validateAndRotate(
      oldJti,
      oldToken,
      newRefreshJti,
      refreshToken,
      this.refreshExpiry(),
    );

    if (result !== 'ok') {
      throw new UnauthorizedException(
        result === 'reused'
          ? 'Refresh token reuse detected. All sessions revoked.'
          : 'Invalid refresh token',
      );
    }
    return { accessToken, refreshToken };
  }

  revokeRefresh(jti: string): void {
    this.store.revoke(jti);
  }

  /** Decodes (without verifying) a refresh token — used by logout to find the session. */
  decodeRefresh(token: string): any {
    try {
      return this.jwt.decode(token);
    } catch {
      return null;
    }
  }

  private signAccessToken(user: AuthUser): string {
    return this.jwt.sign(
      { sub: user.id, email: user.email, jti: crypto.randomUUID() },
      {
        secret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
        expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN as any) || '15m',
      },
    );
  }

  private signRefreshToken(userId: string, jti: string): string {
    return this.jwt.sign(
      { sub: userId, jti },
      {
        secret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
        expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN as any) || '7d',
      },
    );
  }

  private refreshExpiry(): number {
    return Date.now() + 7 * 24 * 60 * 60 * 1000;
  }
}
