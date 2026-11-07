import { SetMetadata, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AppRequest } from '../../common/http/request';
export const Public = () => SetMetadata('public', true);
export const Student = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AppRequest>().student,
);
