import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** Protects the refresh/logout endpoints with the long-lived refresh_token cookie. */
@Injectable()
export class RefreshTokenGuard extends AuthGuard('refresh') {}
