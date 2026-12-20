import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/** Returns the validated JWT payload attached to the request by the strategy. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    return req.user;
  },
);
