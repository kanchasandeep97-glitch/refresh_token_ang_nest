import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Request } from 'express';

/**
 * The access token is read ONLY from the httpOnly `access_token` cookie.
 * It is never read from the Authorization header.
 */
export const accessCookieExtractor = (req: Request): string | null =>
  req?.cookies?.['access_token'] ?? null;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([accessCookieExtractor]),
      ignoreExpiration: false,
      secretOrKey:
        process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-me',
    });
  }

  validate(payload: any) {
    if (!payload.sub) throw new UnauthorizedException();
    return { sub: payload.sub, email: payload.email };
  }
}
