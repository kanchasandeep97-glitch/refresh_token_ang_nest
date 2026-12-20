import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Protects routes with the short-lived access_token cookie. */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
