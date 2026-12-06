import { HttpStatus } from '@nestjs/common';

/**
 * Loi nghiep vu. Moi loi nghiep vu phai nem AppError de tra ve dung dinh dang
 * { code, message } (xem AllExceptionsFilter).
 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly httpStatus: number = HttpStatus.BAD_REQUEST,
  ) {
    super(message);
    this.name = 'AppError';
    Object.setPrototypeOf(this, AppError.prototype);
  }

  static badRequest(code: string, message: string): AppError {
    return new AppError(code, message, HttpStatus.BAD_REQUEST);
  }

  static unauthorized(code: string, message: string): AppError {
    return new AppError(code, message, HttpStatus.UNAUTHORIZED);
  }

  static forbidden(code: string, message: string): AppError {
    return new AppError(code, message, HttpStatus.FORBIDDEN);
  }

  static notFound(code: string, message: string): AppError {
    return new AppError(code, message, HttpStatus.NOT_FOUND);
  }

  static conflict(code: string, message: string): AppError {
    return new AppError(code, message, HttpStatus.CONFLICT);
  }

  static internal(code: string, message: string): AppError {
    return new AppError(code, message, HttpStatus.INTERNAL_SERVER_ERROR);
  }
}
