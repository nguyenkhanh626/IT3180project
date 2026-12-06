/**
 * Giữ lại đường dẫn import cũ './http' - toàn bộ logic đã chuyển sang './client'
 * (tự động gắn access token và refresh khi gặp 401).
 */
export { http, ApiError, AUTH_EXPIRED_EVENT } from './client';
