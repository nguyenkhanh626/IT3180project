/**
 * Lưu trữ token ở localStorage. Với đồ án tách biệt, access token ngắn hạn (15 phút)
 * và refresh token dài hạn (7 ngày) được quản lý tập trung ở đây.
 */
const ACCESS_TOKEN_KEY = 'qlkb.accessToken';
const REFRESH_TOKEN_KEY = 'qlkb.refreshToken';

export const tokenStorage = {
  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  },

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  },

  set(accessToken: string, refreshToken: string): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },

  clear(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },
};
