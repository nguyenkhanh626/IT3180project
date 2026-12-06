import { SetMetadata } from '@nestjs/common';
import { Role } from '../enums';

/** Khoa metadata chua danh sach vai tro duoc phep. */
export const ROLES_KEY = 'roles';

/**
 * Gan danh sach vai tro duoc phep cho handler/controller. RolesGuard se kiem tra
 * request.user.role co nam trong danh sach nay hay khong.
 * Vi du: @Roles(Role.Admin)
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
