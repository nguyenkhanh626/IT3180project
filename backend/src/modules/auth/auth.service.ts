import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { Role } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { Patient } from '../patients/entities/patient.entity';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthResponseDto, AuthUserDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RefreshToken } from './entities/refresh-token.entity';

/**
 * Xu ly dang nhap / xoay vong token / dang xuat (TV1-04, NFR-04).
 * - bcrypt cost 10, access token 15 phut, refresh token 7 ngay.
 * - Refresh token luu hash SHA-256 trong bang refresh_tokens; moi lan refresh
 *   thu hoi token cu (set revoked_at) va cap cap token moi (rotation).
 */
@Injectable()
export class AuthService {
  private readonly accessSecret: string;
  private readonly accessTtl: JwtSignOptions['expiresIn'];
  private readonly refreshSecret: string;
  private readonly refreshTtl: JwtSignOptions['expiresIn'];

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    @InjectRepository(Patient)
    private readonly patientRepository: Repository<Patient>,
  ) {
    this.accessSecret = this.configService.getOrThrow<string>('jwt.accessSecret');
    this.accessTtl = this.configService.getOrThrow<string>(
      'jwt.accessTtl',
    ) as unknown as JwtSignOptions['expiresIn'];
    this.refreshSecret = this.configService.getOrThrow<string>('jwt.refreshSecret');
    this.refreshTtl = this.configService.getOrThrow<string>(
      'jwt.refreshTtl',
    ) as unknown as JwtSignOptions['expiresIn'];
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.usersService.findByUsername(dto.username.trim());
    if (!user) {
      throw AppError.unauthorized(
        ErrorCodes.INVALID_CREDENTIALS,
        'Sai ten dang nhap hoac mat khau.',
      );
    }
    if (!user.isActive) {
      throw AppError.forbidden(ErrorCodes.ACCOUNT_INACTIVE, 'Tai khoan da bi khoa.');
    }

    const matches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matches) {
      throw AppError.unauthorized(
        ErrorCodes.INVALID_CREDENTIALS,
        'Sai ten dang nhap hoac mat khau.',
      );
    }

    const patientId = await this.resolvePatientId(user);
    return this.issueTokens(user, patientId);
  }

  async refresh(dto: RefreshTokenDto): Promise<AuthResponseDto> {
    const tokenHash = this.hashToken(dto.refreshToken);
    const record = await this.refreshTokenRepository.findOne({ where: { tokenHash } });
    if (!record) {
      throw AppError.unauthorized(ErrorCodes.TOKEN_INVALID, 'Refresh token khong hop le.');
    }
    if (record.revokedAt) {
      throw AppError.unauthorized(ErrorCodes.TOKEN_REVOKED, 'Refresh token da bi thu hoi.');
    }
    if (record.expiresAt.getTime() <= Date.now()) {
      throw AppError.unauthorized(ErrorCodes.TOKEN_INVALID, 'Refresh token da het han.');
    }

    try {
      await this.jwtService.verifyAsync(dto.refreshToken, { secret: this.refreshSecret });
    } catch {
      throw AppError.unauthorized(ErrorCodes.TOKEN_INVALID, 'Refresh token khong hop le.');
    }

    // Xoay vong: thu hoi token cu truoc khi cap cap token moi.
    record.revokedAt = new Date();
    await this.refreshTokenRepository.save(record);

    const user = await this.usersService.findById(record.userId);
    if (!user || !user.isActive) {
      throw AppError.unauthorized(ErrorCodes.ACCOUNT_INACTIVE, 'Tai khoan khong kha dung.');
    }

    const patientId = await this.resolvePatientId(user);
    return this.issueTokens(user, patientId);
  }

  async logout(dto: RefreshTokenDto): Promise<{ success: boolean }> {
    const tokenHash = this.hashToken(dto.refreshToken);
    const record = await this.refreshTokenRepository.findOne({ where: { tokenHash } });
    if (record && !record.revokedAt) {
      record.revokedAt = new Date();
      await this.refreshTokenRepository.save(record);
    }
    return { success: true };
  }

  async me(userId: string): Promise<AuthUserDto> {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw AppError.notFound(ErrorCodes.RESOURCE_NOT_FOUND, 'Khong tim thay nguoi dung.');
    }
    const patientId = await this.resolvePatientId(user);
    return this.toUserDto(user, patientId);
  }

  private async issueTokens(user: User, patientId: string | null): Promise<AuthResponseDto> {
    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        role: user.role,
        username: user.username,
        patientId: patientId ?? undefined,
      },
      { secret: this.accessSecret, expiresIn: this.accessTtl },
    );

    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, jti: randomUUID() },
      { secret: this.refreshSecret, expiresIn: this.refreshTtl },
    );

    await this.persistRefreshToken(user.id, refreshToken);
    return { accessToken, refreshToken, user: this.toUserDto(user, patientId) };
  }

  private async persistRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const decoded = this.jwtService.decode(refreshToken) as { exp?: number } | null;
    const expiresAt = decoded?.exp
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const entity = this.refreshTokenRepository.create({
      userId,
      tokenHash: this.hashToken(refreshToken),
      expiresAt,
      revokedAt: null,
    });
    await this.refreshTokenRepository.save(entity);
  }

  private async resolvePatientId(user: User): Promise<string | null> {
    if (user.role !== Role.Patient) {
      return null;
    }
    const patient = await this.patientRepository.findOne({ where: { userId: user.id } });
    return patient?.id ?? null;
  }

  private toUserDto(user: User, patientId: string | null): AuthUserDto {
    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      patientId,
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
