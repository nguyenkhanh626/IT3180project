import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppError } from '../errors/app-error';
import { ErrorCodes } from '../errors/error-codes';

export interface ErrorResponseBody {
  code: string;
  message: string;
}

/**
 * Chuan hoa moi loi tra ve client thanh { code, message }.
 * - AppError: dung nguyen code/httpStatus.
 * - HttpException (bao gom ValidationPipe): VALIDATION_ERROR cho 400, con lai lay ten HttpStatus.
 * - Loi khong xac dinh: INTERNAL_SERVER_ERROR, khong leak chi tiet.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, body } = this.toErrorResponse(exception);

    const logContext = `${request.method} ${request.originalUrl ?? request.url}`;
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(`${logContext} -> ${status} ${body.code}`, this.stackOf(exception));
    } else {
      this.logger.warn(`${logContext} -> ${status} ${body.code}: ${body.message}`);
    }

    response.status(status).json(body);
  }

  private toErrorResponse(exception: unknown): { status: number; body: ErrorResponseBody } {
    if (exception instanceof AppError) {
      return {
        status: exception.httpStatus,
        body: { code: exception.code, message: exception.message },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const message = this.extractMessage(exception.getResponse(), exception.message);

      return {
        status,
        body: {
          code:
            status === HttpStatus.BAD_REQUEST
              ? ErrorCodes.VALIDATION_ERROR
              : this.defaultCode(status),
          message,
        },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        code: ErrorCodes.INTERNAL_SERVER_ERROR,
        message: 'He thong gap loi, vui long thu lai sau.',
      },
    };
  }

  private extractMessage(payload: string | object, fallback: string): string {
    if (typeof payload === 'string') {
      return payload;
    }

    const message = (payload as { message?: string | string[] }).message;

    if (Array.isArray(message)) {
      return message.join('; ');
    }

    return typeof message === 'string' && message.length > 0 ? message : fallback;
  }

  private defaultCode(status: number): string {
    const name = HttpStatus[status];
    return typeof name === 'string' ? name : 'HTTP_ERROR';
  }

  private stackOf(exception: unknown): string | undefined {
    return exception instanceof Error ? exception.stack : undefined;
  }
}
