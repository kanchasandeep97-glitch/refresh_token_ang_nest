import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

export interface RefreshSession {
  userId: string;
  tokenHash: string;
  expiresAt: number;
  createdAt: number;
}

/**
 * In-memory refresh-token session store.
 *
 * In production, replace this with a database table (one row per session,
 * keyed by the refresh token's `jti`). The interface stays the same.
 *
 * Security properties implemented here:
 *  - Only the SHA-256 hash of the refresh token is stored, never the token itself.
 *  - Rotation: every refresh issues a brand-new token and invalidates the old one.
 *  - Reuse detection: if an already-rotated token is presented again, ALL
 *    sessions for that user are revoked (possible token theft).
 */
@Injectable()
export class RefreshTokenStore {
  /** jti -> active session */
  private sessions = new Map<string, RefreshSession>();

  /** jti -> userId for tokens that were already rotated (reuse detection) */
  private usedJtis = new Map<string, string>();

  hash(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  create(jti: string, userId: string, token: string, expiresAt: number): void {
    this.sessions.set(jti, {
      userId,
      tokenHash: this.hash(token),
      expiresAt,
      createdAt: Date.now(),
    });
  }

  find(jti: string): RefreshSession | undefined {
    return this.sessions.get(jti);
  }

  revoke(jti: string): void {
    this.sessions.delete(jti);
  }

  revokeAllForUser(userId: string): void {
    for (const [jti, session] of this.sessions) {
      if (session.userId === userId) this.sessions.delete(jti);
    }
  }

  /**
   * Validates the presented refresh token and rotates it.
   * Returns 'ok' on success, 'reused' if a rotated token was replayed
   * (all user sessions are revoked in that case), or 'unknown'.
   */
  validateAndRotate(
    oldJti: string,
    oldToken: string,
    newJti: string,
    newToken: string,
    newExpiresAt: number,
  ): 'ok' | 'reused' | 'unknown' {
    const session = this.sessions.get(oldJti);

    if (!session) {
      if (this.usedJtis.has(oldJti)) {
        // An already-rotated token was presented again -> possible theft.
        this.revokeAllForUser(this.usedJtis.get(oldJti) as string);
        return 'reused';
      }
      return 'unknown';
    }

    if (session.tokenHash !== this.hash(oldToken)) {
      this.revokeAllForUser(session.userId);
      return 'reused';
    }

    if (session.expiresAt < Date.now()) {
      this.sessions.delete(oldJti);
      return 'unknown';
    }

    // Rotate: invalidate the old token, remember it for reuse detection.
    this.sessions.delete(oldJti);
    this.usedJtis.set(oldJti, session.userId);
    this.create(newJti, session.userId, newToken, newExpiresAt);
    return 'ok';
  }
}
