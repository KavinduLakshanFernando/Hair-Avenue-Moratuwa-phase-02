import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';

export const CurrentUser = createParamDecorator(
  (data: keyof CurrentUserDto | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as CurrentUserDto;

    return data ? user?.[data] : user;
  },
);

