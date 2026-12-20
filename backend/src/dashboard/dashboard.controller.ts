import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

/** Demo protected endpoint — only reachable with a valid access_token cookie. */
@Controller('api/dashboard')
export class DashboardController {
  @Get()
  @UseGuards(JwtAuthGuard)
  getData(@CurrentUser() user: any) {
    return {
      message: 'This data is protected by the access_token cookie.',
      user: { id: user.sub, email: user.email },
      timestamp: new Date().toISOString(),
    };
  }
}
