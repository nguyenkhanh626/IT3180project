import { SetMetadata } from '@nestjs/common';

/** Khoa metadata danh dau route cong khai (khong can JWT). */
export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Danh dau controller/handler la cong khai. JwtAuthGuard toan cuc se bo qua route nay.
 * Vi du: @Public() tren POST auth/login, GET specialties.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
