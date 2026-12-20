import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';

/**
 * The refresh token is read ONLY from the httpOnly `refresh_token` cookie.
 * It is never read from the Authorization header.
 */
export const refreshCookieExtractor = (req: Request): string | null =>
  req?.cookies?.['refresh_token'] ?? null;

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(Strategy, 'refresh') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([refreshCookieExtractor]),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-me',
      passReqToCallback: true,
    });
  }

  validate(req: Request, payload: any) {
    const token = req.cookies?.['refresh_token'];
    if (!payload.sub || !payload.jti || !token) {
      throw new UnauthorizedException();
    }
    // Attach the raw token so the service can verify it against the store hash.
    return { sub: payload.sub, jti: payload.jti, token };
  }
}
