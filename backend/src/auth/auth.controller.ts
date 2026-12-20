import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RefreshTokenGuard } from './guards/refresh-token.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

/**
 * Auth endpoints. Tokens are sent ONLY as httpOnly cookies —
 * never in response bodies and never in Authorization headers.
 */
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.validateUser(dto.email, dto.password);
    const { accessToken, refreshToken } = this.auth.createTokens(user);
    this.setCookies(res, accessToken, refreshToken);
    // Response body contains NO tokens — only safe user info.
    return { user: { id: user.id, email: user.email } };
  }

  @Post('refresh')
  @UseGuards(RefreshTokenGuard)
  refresh(
    @CurrentUser() user: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, refreshToken } = this.auth.rotateRefreshForUser(
      user.sub,
      user.jti,
      user.token,
    );
    this.setCookies(res, accessToken, refreshToken);
    return { ok: true };
  }

  @Post('logout')
  logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Revoke the session if we can identify it, then always clear cookies.
    const token = req.cookies?.['refresh_token'];
    if (token) {
      const payload = this.auth.decodeRefresh(token);
      if (payload?.jti) this.auth.revokeRefresh(payload.jti);
    }
    this.clearCookies(res);
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: any) {
    const dbUser = this.auth.findById(user.sub);
    return {
      user: {
        id: dbUser?.id ?? user.sub,
        email: dbUser?.email ?? user.email,
      },
    };
  }

  private setCookies(res: Response, accessToken: string, refreshToken: string) {
    const secure = process.env.COOKIE_SECURE === 'true';
    const sameSite = (process.env.COOKIE_SAME_SITE as any) || 'lax';

    // Short-lived access token — sent with every protected request.
    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure,
      sameSite,
      path: '/',
      maxAge: 15 * 60 * 1000, // 15 minutes
    });

    // Long-lived refresh token — scoped to /auth so it is only sent
    // to the refresh/logout endpoints, not to every API call.
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure,
      sameSite,
      path: '/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });
  }

  private clearCookies(res: Response) {
    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/auth' });
  }
}
