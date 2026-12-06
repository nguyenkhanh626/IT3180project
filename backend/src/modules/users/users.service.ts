import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { FindOptionsWhere, ILike, Not, Repository } from 'typeorm';
import { Role } from '../../common/enums';
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';
import { CreateUserDto, STAFF_ROLES } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { AdminUserDto, PaginatedUsersDto } from './dto/user-response.dto';
import { User } from './entities/user.entity';

/** Chi phi bam mat khau, dong bo voi seed va auth (bcrypt cost 10). */
const BCRYPT_COST = 10;

/**
 * Truy van va quan ly tai khoan nguoi dung.
 * TV1-04 dung findByUsername/findById cho module auth; TV1-06 bo sung CRUD cho admin.
 */
@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  findByUsername(username: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { username } });
  }

  findById(id: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id } });
  }

  /** Danh sach tai khoan co phan trang, loc vai tro va tim kiem (man hinh quan tri TV1-06). */
  async findAll(query: QueryUsersDto): Promise<PaginatedUsersDto> {
    const [users, total] = await this.userRepository.findAndCount({
      where: this.buildListWhere(query),
      order: { createdAt: 'DESC' },
      skip: query.skip,
      take: query.limit,
    });

    return {
      data: users.map((user) => this.toDto(user)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async findDetailById(id: string): Promise<AdminUserDto> {
    const user = await this.findOrFail(id);
    return this.toDto(user);
  }

  /** Tao tai khoan nhan vien. Khong cho tao vai tro patient (TV3 xu ly qua dang ky). */
  async create(dto: CreateUserDto): Promise<AdminUserDto> {
    if (!STAFF_ROLES.includes(dto.role)) {
      throw AppError.badRequest(
        ErrorCodes.ROLE_NOT_ALLOWED,
        'Chi duoc tao tai khoan quan tri, le tan, bac si hoac duoc si.',
      );
    }

    const username = dto.username.trim();
    const existingUsername = await this.userRepository.findOne({ where: { username } });
    if (existingUsername) {
      throw AppError.conflict(ErrorCodes.USERNAME_TAKEN, 'Ten dang nhap da ton tai.');
    }

    const email = dto.email?.trim() || null;
    if (email) {
      const existingEmail = await this.userRepository.findOne({ where: { email } });
      if (existingEmail) {
        throw AppError.conflict(ErrorCodes.EMAIL_TAKEN, 'Email da duoc su dung.');
      }
    }

    const user = this.userRepository.create({
      username,
      passwordHash: await bcrypt.hash(dto.password, BCRYPT_COST),
      fullName: dto.fullName.trim(),
      email,
      phone: dto.phone?.trim() || null,
      role: dto.role,
      isActive: true,
    });

    const saved = await this.userRepository.save(user);
    return this.toDto(saved);
  }

  /** Cap nhat thong tin / vai tro / trang thai khoa tai khoan. */
  async update(id: string, dto: UpdateUserDto): Promise<AdminUserDto> {
    const user = await this.findOrFail(id);

    if (dto.email !== undefined) {
      const email = dto.email?.trim() || null;
      if (email && email !== user.email) {
        const existingEmail = await this.userRepository.findOne({
          where: { email, id: Not(id) },
        });
        if (existingEmail) {
          throw AppError.conflict(ErrorCodes.EMAIL_TAKEN, 'Email da duoc su dung.');
        }
      }
      user.email = email;
    }

    if (dto.fullName !== undefined) {
      user.fullName = dto.fullName.trim();
    }
    if (dto.phone !== undefined) {
      user.phone = dto.phone?.trim() || null;
    }
    if (dto.role !== undefined) {
      user.role = dto.role;
    }
    if (dto.isActive !== undefined) {
      user.isActive = dto.isActive;
    }

    const saved = await this.userRepository.save(user);
    return this.toDto(saved);
  }

  /** Dat lai mat khau cho tai khoan (admin khong can mat khau cu). */
  async resetPassword(id: string, dto: ResetPasswordDto): Promise<void> {
    const user = await this.findOrFail(id);
    user.passwordHash = await bcrypt.hash(dto.password, BCRYPT_COST);
    await this.userRepository.save(user);
  }

  private buildListWhere(query: QueryUsersDto): FindOptionsWhere<User> | FindOptionsWhere<User>[] {
    const base: FindOptionsWhere<User> = {};
    if (query.role) {
      base.role = query.role;
    }

    const keyword = query.keyword?.trim();
    if (!keyword) {
      return base;
    }

    const pattern = ILike(`%${keyword}%`);
    return [
      { ...base, username: pattern },
      { ...base, fullName: pattern },
      { ...base, email: pattern },
    ];
  }

  private async findOrFail(id: string): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw AppError.notFound(ErrorCodes.RESOURCE_NOT_FOUND, 'Khong tim thay tai khoan.');
    }
    return user;
  }

  /** Loai bo password_hash truoc khi tra ve client. */
  private toDto(user: User): AdminUserDto {
    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
