/**
 * Helper dung chung cho cac kich ban k6 cua TV1-12 (NFR-01..03).
 *
 * Chay trong container grafana/k6, tro ve backend qua host:
 *   docker run --rm -i --network host -v ${PWD}/docs/k6:/scripts grafana/k6 run /scripts/nfr01-search-patients.js
 * Tren Windows Docker Desktop co the dung BASE_URL=http://host.docker.internal:3000/api
 * hoac gan container vao network cua compose (it3180-hospital-net) va dung http://backend:3000/api.
 */
import http from 'k6/http';
import { check } from 'k6';

export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000/api';
export const DEMO_PASSWORD = __ENV.DEMO_PASSWORD || 'Demo@123';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** Dang nhap va tra ve access token; nem loi ngay neu that bai de fail fast. */
export function login(username, password = DEMO_PASSWORD) {
  const res = http.post(`${BASE_URL}/auth/login`, JSON.stringify({ username, password }), {
    headers: JSON_HEADERS,
    tags: { name: 'auth_login' },
  });

  const ok = check(res, {
    'login tra ve 200': (r) => r.status === 200,
    'login co accessToken': (r) => Boolean(safeJson(r, 'accessToken')),
  });
  if (!ok) {
    throw new Error(`Dang nhap "${username}" that bai: HTTP ${res.status} - ${res.body}`);
  }
  return safeJson(res, 'accessToken');
}

export function safeJson(res, key) {
  try {
    return key ? res.json(key) : res.json();
  } catch (err) {
    return null;
  }
}

export function authParams(token, name, extraTags) {
  return {
    headers: { Authorization: `Bearer ${token}`, ...JSON_HEADERS },
    tags: Object.assign({ name }, extraTags || {}),
  };
}

/** Ngay hom truoc theo dinh dang YYYY-MM-DD (du lieu bulk nam trong qua khu). */
export function previousDate() {
  const d = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

/** Ngay lam viec ke tiep sau `days` ngay (T2-T6) de dat lich hen. */
export function nextWorkday(days) {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() + 1);
  }
  return d.toISOString().slice(0, 10);
}

export function pick(items, index) {
  return items[index % items.length];
}

/** Tu khoa tim kiem: ten tieng Viet co dau, so CCCD bulk, so dien thoai bulk. */
export const SEARCH_TERMS = [
  'Nguyễn',
  'Trần',
  'Lê',
  'Phạm',
  'Hoàng',
  'Vũ',
  'Đặng',
  '07920001',
  '0399',
  'BN-',
];
