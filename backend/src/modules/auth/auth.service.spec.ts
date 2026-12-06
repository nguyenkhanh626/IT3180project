import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Role } from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { Patient } from '../patients/entities/patient.entity';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { RefreshToken } from './entities/refresh-token.entity';

function makeUser(overrides: Partial<User> = {}): User {
  const base: User = {
    id: 'user-1',
    username: 'admin',
    passwordHash: '',
    fullName: 'Quan tri vien',
    email: null,
    phone: null,
    role: Role.Admin,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  return Object.assign(base, overrides);
}

describe('AuthService', () => {
  const findByUsername = jest.fn();
  const findById = jest.fn();
  const signAsync = jest.fn();
  const verifyAsync = jest.fn();
  const decode = jest.fn();
  const refreshFindOne = jest.fn();
  const refreshCreate = jest.fn();
  const refreshSave = jest.fn();
  const patientFindOne = jest.fn();
  const getOrThrow = jest.fn();

  const usersService = { findByUsername, findById } as unknown as UsersService;
  const jwtService = { signAsync, verifyAsync, decode } as unknown as JwtService;
  const configService = { getOrThrow } as unknown as ConfigService;
  const refreshTokenRepository = {
    findOne: refreshFindOne,
    create: refreshCreate,
    save: refreshSave,
  } as unknown as Repository<RefreshToken>;
  const patientRepository = { findOne: patientFindOne } as unknown as Repository<Patient>;

  let service: AuthService;

  beforeEach(() => {
    jest.resetAllMocks();

    getOrThrow.mockImplementation((key: string) => {
      const values: Record<string, string> = {
        'jwt.accessSecret': 'access-secret',
        'jwt.accessTtl': '15m',
        'jwt.refreshSecret': 'refresh-secret',
        'jwt.refreshTtl': '7d',
      };
      return values[key] ?? '';
    });
    refreshCreate.mockImplementation((value: Partial<RefreshToken>) => value);
    refreshSave.mockImplementation((value: unknown) => Promise.resolve(value));

    service = new AuthService(
      usersService,
      jwtService,
      configService,
      refreshTokenRepository,
      patientRepository,
    );
  });

  describe('login', () => {
    it('tra ve cap token khi thong tin hop le', async () => {
      const passwordHash = await bcrypt.hash('Demo@123', 10);
      findByUsername.mockResolvedValue(makeUser({ passwordHash }));
      signAsync.mockResolvedValueOnce('access-token').mockResolvedValueOnce('refresh-token');
      decode.mockReturnValue({ exp: Math.floor(Date.now() / 1000) + 3600 });
      patientFindOne.mockResolvedValue(null);

      const result = await service.login({ username: 'admin', password: 'Demo@123' });

      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
      expect(result.user.username).toBe('admin');
      expect(refreshSave).toHaveBeenCalledTimes(1);
    });

    it('sai mat khau nem INVALID_CREDENTIALS', async () => {
      const passwordHash = await bcrypt.hash('correct-password', 10);
      findByUsername.mockResolvedValue(makeUser({ passwordHash }));

      await expect(service.login({ username: 'admin', password: 'wrong' })).rejects.toMatchObject({
        code: ErrorCodes.INVALID_CREDENTIALS,
      });
    });

    it('tai khoan bi khoa nem ACCOUNT_INACTIVE', async () => {
      findByUsername.mockResolvedValue(makeUser({ isActive: false }));

      await expect(service.login({ username: 'admin', password: 'any' })).rejects.toMatchObject({
        code: ErrorCodes.ACCOUNT_INACTIVE,
      });
    });
  });

  describe('refresh', () => {
    it('xoay vong token: thu hoi token cu va cap cap token moi', async () => {
      const record = {
        id: 'rt-1',
        userId: 'user-1',
        tokenHash: 'hash',
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        createdAt: new Date(),
      } as RefreshToken;
      refreshFindOne.mockResolvedValue(record);
      verifyAsync.mockResolvedValue({});
      findById.mockResolvedValue(makeUser());
      patientFindOne.mockResolvedValue(null);
      signAsync.mockResolvedValueOnce('access-2').mockResolvedValueOnce('refresh-2');
      decode.mockReturnValue({ exp: Math.floor(Date.now() / 1000) + 3600 });

      const result = await service.refresh({ refreshToken: 'old-refresh' });

      expect(result.accessToken).toBe('access-2');
      expect(record.revokedAt).toBeInstanceOf(Date);
      expect(refreshSave).toHaveBeenCalled();
    });

    it('refresh token da bi thu hoi nem TOKEN_REVOKED', async () => {
      refreshFindOne.mockResolvedValue({ revokedAt: new Date() });

      await expect(service.refresh({ refreshToken: 'x' })).rejects.toMatchObject({
        code: ErrorCodes.TOKEN_REVOKED,
      });
    });

    it('refresh token khong ton tai nem TOKEN_INVALID', async () => {
      refreshFindOne.mockResolvedValue(null);

      await expect(service.refresh({ refreshToken: 'x' })).rejects.toMatchObject({
        code: ErrorCodes.TOKEN_INVALID,
      });
    });
  });
});
