import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Role } from '../../common/enums';
import { ErrorCodes } from '../../common/errors/error-codes';
import { QueryUsersDto } from './dto/query-users.dto';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

function makeUser(overrides: Partial<User> = {}): User {
  const base: User = {
    id: '11111111-1111-1111-1111-111111111111',
    username: 'letan3',
    passwordHash: '',
    fullName: 'Le tan Ba',
    email: 'letan3@hospital.local',
    phone: null,
    role: Role.Receptionist,
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };
  return Object.assign(base, overrides);
}

describe('UsersService', () => {
  const findOne = jest.fn();
  const create = jest.fn();
  const save = jest.fn();
  const findAndCount = jest.fn();

  const repository = {
    findOne,
    create,
    save,
    findAndCount,
  } as unknown as Repository<User>;

  let service: UsersService;

  beforeEach(() => {
    jest.resetAllMocks();
    create.mockImplementation((value: Partial<User>) => value);
    save.mockImplementation((value: unknown) => Promise.resolve(value));
    service = new UsersService(repository);
  });

  describe('create', () => {
    it('tu choi vai tro patient voi ROLE_NOT_ALLOWED', async () => {
      await expect(
        service.create({
          username: 'bn99',
          password: 'Demo@123',
          fullName: 'Benh nhan 99',
          role: Role.Patient,
        }),
      ).rejects.toMatchObject({ code: ErrorCodes.ROLE_NOT_ALLOWED });
      expect(save).not.toHaveBeenCalled();
    });

    it('bao loi USERNAME_TAKEN khi trung ten dang nhap', async () => {
      findOne.mockResolvedValueOnce(makeUser());

      await expect(
        service.create({
          username: 'letan3',
          password: 'Demo@123',
          fullName: 'Le tan Ba',
          role: Role.Receptionist,
        }),
      ).rejects.toMatchObject({ code: ErrorCodes.USERNAME_TAKEN });
    });

    it('bam mat khau va khong tra password_hash', async () => {
      findOne.mockResolvedValue(null);

      const result = await service.create({
        username: 'bs99',
        password: 'Secret@123',
        fullName: 'Bac si 99',
        email: 'bs99@hospital.local',
        role: Role.Doctor,
      });

      const savedArg = save.mock.calls[0][0] as User;
      await expect(bcrypt.compare('Secret@123', savedArg.passwordHash)).resolves.toBe(true);
      expect(result).not.toHaveProperty('passwordHash');
      expect(result.username).toBe('bs99');
    });
  });

  describe('update', () => {
    it('khoa tai khoan khi truyen isActive = false', async () => {
      findOne.mockResolvedValueOnce(makeUser());

      const result = await service.update('11111111-1111-1111-1111-111111111111', {
        isActive: false,
      });

      expect(result.isActive).toBe(false);
      expect(save).toHaveBeenCalledTimes(1);
    });

    it('nem RESOURCE_NOT_FOUND khi tai khoan khong ton tai', async () => {
      findOne.mockResolvedValueOnce(null);

      await expect(
        service.update('22222222-2222-2222-2222-222222222222', { fullName: 'X' }),
      ).rejects.toMatchObject({ code: ErrorCodes.RESOURCE_NOT_FOUND });
    });
  });

  describe('resetPassword', () => {
    it('bam lai mat khau moi', async () => {
      findOne.mockResolvedValueOnce(makeUser());

      await service.resetPassword('11111111-1111-1111-1111-111111111111', {
        password: 'NewPass@456',
      });

      const savedArg = save.mock.calls[0][0] as User;
      await expect(bcrypt.compare('NewPass@456', savedArg.passwordHash)).resolves.toBe(true);
    });
  });

  describe('findAll', () => {
    it('tra ve danh sach da phan trang', async () => {
      findAndCount.mockResolvedValueOnce([[makeUser()], 1]);
      const query: QueryUsersDto = new QueryUsersDto();
      query.page = 1;
      query.limit = 20;

      const result = await service.findAll(query);

      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].username).toBe('letan3');
    });
  });
});
