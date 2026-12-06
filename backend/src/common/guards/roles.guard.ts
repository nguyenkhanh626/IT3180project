import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { Role } from '../enums';
import { AppError } from '../errors/app-error';
import { ErrorCodes } from '../errors/error-codes';
import { AuthUser } from '../types/auth-user.interface';

/**
 * Guard phan quyen theo vai tro. Chi kiem tra khi route/controller co @Roles(...);
 * route khong gan @Roles thi cho qua (JwtAuthGuard da dam bao da dang nhap).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = request.user;
    if (!user) {
      throw AppError.unauthorized(ErrorCodes.UNAUTHORIZED, 'Chua xac thuc.');
    }

    if (!requiredRoles.includes(user.role)) {
      throw AppError.forbidden(ErrorCodes.FORBIDDEN, 'Ban khong co quyen thuc hien thao tac nay.');
    }

    return true;
  }
}
