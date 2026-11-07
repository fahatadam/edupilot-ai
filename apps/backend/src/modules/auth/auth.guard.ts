import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TokenVerifier } from './token-verifier.service';
import type { AppRequest } from '../../common/http/request';
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private verifier: TokenVerifier,
  ) {}
  async canActivate(context: ExecutionContext) {
    if (
      this.reflector.getAllAndOverride<boolean>('public', [
        context.getHandler(),
        context.getClass(),
      ])
    )
      return true;
    const req = context.switchToHttp().getRequest<AppRequest>();
    const match = /^Bearer ([^\s]+)$/.exec(req.headers.authorization ?? '');
    if (!match?.[1]) throw new UnauthorizedException('Sign in to continue.');
    req.student = await this.verifier.verify(match[1]);
    if (req.student.role !== 'student')
      throw new ForbiddenException('This endpoint is restricted to student accounts.');
    return true;
  }
}
