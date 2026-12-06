import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { Role } from '../enums';
import { AppError } from '../errors/app-error';
import { ErrorCodes } from '../errors/error-codes';
import { AuthUser } from '../types/auth-user.interface';

/** Payload nam trong access token do module auth phat hanh (TV1-04). */
interface JwtPayload {
  sub: string;
  role: Role;
  patientId?: string;
  username?: string;
}

/**
 * Guard JWT toan cuc: moi route deu phai co access token hop le,
 * tru route duoc danh dau @Public(). Sau khi verify, gan payload vao request.user.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = this.extractBearerToken(request);
    if (!token) {
      throw AppError.unauthorized(ErrorCodes.UNAUTHORIZED, 'Thieu access token.');
    }

    const secret = this.configService.getOrThrow<string>('jwt.accessSecret');

    try {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, { secret });
      request.user = {
        id: payload.sub,
        role: payload.role,
        patientId: payload.patientId,
        username: payload.username,
      };
      return true;
    } catch {
      throw AppError.unauthorized(
        ErrorCodes.UNAUTHORIZED,
        'Access token khong hop le hoac da het han.',
      );
    }
  }

  private extractBearerToken(request: Request): string | undefined {
    const header = request.headers.authorization;
    if (!header) {
      return undefined;
    }

    const [scheme, token] = header.split(' ');
    return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
  }
}
