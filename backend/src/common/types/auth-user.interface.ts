import { Role } from '../enums';

/**
 * Nguoi dung da xac thuc, duoc JwtAuthGuard gan vao request.user.
 * patientId chi co khi tai khoan role patient da lien ket ho so (BR-07);
 * @CurrentUser() tra ve chinh interface nay.
 */
export interface AuthUser {
  id: string;
  role: Role;
  patientId?: string;
  username?: string;
}
