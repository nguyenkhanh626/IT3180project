/**
 * NFR-02: cac API con lai phai co p95 < 1 giay voi 30 nguoi dung dong thoi.
 * Kich ban tron nhieu vai tro (le tan, duoc si, bac si, admin) tren cac man hinh chinh.
 *
 * Chay (PowerShell, tu thu muc goc repo):
 *   docker run --rm -i --network it3180-hospital-net -v "${PWD}\docs\k6:/scripts" `
 *     -e BASE_URL=http://backend:3000/api grafana/k6 run /scripts/nfr02-mixed-30users.js
 *
 * Bien moi truong: VUS (mac dinh 30), DURATION (mac dinh 2m).
 */
import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, authParams, login, previousDate } from './common.js';

const VUS = Number(__ENV.VUS || 30);
const DURATION = __ENV.DURATION || '2m';
const MEDICINE_TERMS = ['para', 'amox', 'vitamin', 'omeprazole', 'cefixime'];

export const options = {
  scenarios: {
    mixed_api: {
      executor: 'constant-vus',
      vus: VUS,
      duration: DURATION,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000'],
    checks: ['rate>0.99'],
  },
};

export function setup() {
  const date = previousDate();
  const monthStart = `${date.slice(0, 7)}-01`;
  return {
    date,
    monthStart,
    receptionist: login('letan1'),
    pharmacist: login('duoc1'),
    admin: login('admin'),
    doctor: login('bs01'),
  };
}

export default function (data) {
  const choice = Math.floor(Math.random() * 100);
  const params = (token, name) => authParams(token, name);

  let res;
  let label = '';

  if (choice < 22) {
    label = 'GET /patients';
    res = http.get(
      `${BASE_URL}/patients?q=${encodeURIComponent('07920001')}&page=1&limit=20`,
      params(data.receptionist, 'patients_list'),
    );
  } else if (choice < 40) {
    label = 'GET /appointments';
    res = http.get(
      `${BASE_URL}/appointments?date=${data.date}`,
      params(data.receptionist, 'appointments_by_date'),
    );
  } else if (choice < 56) {
    label = 'GET /invoices';
    res = http.get(
      `${BASE_URL}/invoices?status=issued&page=1&limit=20`,
      params(data.receptionist, 'invoices_issued'),
    );
  } else if (choice < 70) {
    label = 'GET /prescriptions';
    res = http.get(
      `${BASE_URL}/prescriptions?status=issued&page=1&limit=20`,
      params(data.pharmacist, 'prescriptions_issued'),
    );
  } else if (choice < 82) {
    label = 'GET /medicines';
    const term = MEDICINE_TERMS[Math.floor(Math.random() * MEDICINE_TERMS.length)];
    res = http.get(
      `${BASE_URL}/medicines?q=${encodeURIComponent(term)}&page=1&limit=20`,
      params(data.doctor, 'medicines_search'),
    );
  } else if (choice < 92) {
    label = 'GET /reports/revenue';
    res = http.get(
      `${BASE_URL}/reports/revenue?from=${data.monthStart}&to=${data.date}`,
      params(data.admin, 'revenue_report'),
    );
  } else {
    label = 'GET /auth/me';
    res = http.get(`${BASE_URL}/auth/me`, params(data.receptionist, 'auth_me'));
  }

  check(res, {
    [`${label} tra ve 200`]: (r) => r.status === 200,
  });
}
