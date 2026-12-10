/**
 * NFR-01: tim benh nhan tren ho so 10.000+ phai co p95 < 500 ms.
 *
 * Chay (PowerShell, tu thu muc goc repo):
 *   docker run --rm -i --network it3180-hospital-net -v "${PWD}\docs\k6:/scripts" `
 *     -e BASE_URL=http://backend:3000/api grafana/k6 run /scripts/nfr01-search-patients.js
 *
 * Bien moi truong: VUS (mac dinh 10), DURATION (mac dinh 1m), USERNAME (mac dinh letan1).
 */
import http from 'k6/http';
import { check } from 'k6';
import { BASE_URL, SEARCH_TERMS, authParams, login, pick } from './common.js';

const VUS = Number(__ENV.VUS || 10);
const DURATION = __ENV.DURATION || '1m';

export const options = {
  scenarios: {
    search_patients: {
      executor: 'constant-vus',
      vus: VUS,
      duration: DURATION,
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{name:patients_search}': ['p(95)<500'],
    checks: ['rate>0.99'],
  },
};

export function setup() {
  return { token: login(__ENV.USERNAME || 'letan1') };
}

export default function (data) {
  const term = pick(SEARCH_TERMS, Math.floor(Math.random() * SEARCH_TERMS.length));
  const page = 1 + Math.floor(Math.random() * 5);
  const url = `${BASE_URL}/patients?q=${encodeURIComponent(term)}&page=${page}&limit=20`;

  const res = http.get(url, authParams(data.token, 'patients_search'));
  check(res, {
    'tim kiem tra ve 200': (r) => r.status === 200,
    'co du lieu phan trang': (r) => {
      try {
        const body = r.json();
        return Boolean(body && body.meta && Array.isArray(body.data));
      } catch (err) {
        return false;
      }
    },
  });
}
