/**
 * NFR-03: 20 request dat cung mot khung gio cung luc -> dung 1 request thanh cong,
 * 19 request con lai nhan HTTP 409 (APPOINTMENT_SLOT_TAKEN).
 *
 * Chay (PowerShell, tu thu muc goc repo):
 *   docker run --rm -i --network it3180-hospital-net -v "${PWD}\docs\k6:/scripts" `
 *     -e BASE_URL=http://backend:3000/api grafana/k6 run /scripts/nfr03-book-same-slot.js
 *
 * Bien moi truong: VUS (mac dinh 20), DAYS_AHEAD (mac dinh 7).
 * Teardown huy cac lich hen do kich ban tao ra de chay lai duoc nhieu lan.
 */
import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';
import { BASE_URL, authParams, login, nextWorkday, safeJson } from './common.js';

const VUS = Number(__ENV.VUS || 20);
const DAYS_AHEAD = Number(__ENV.DAYS_AHEAD || 7);
const MARKER = '[k6] NFR-03';

const slotSuccess = new Counter('slot_success');
const slotConflict = new Counter('slot_conflict');
const slotOther = new Counter('slot_other');

export const options = {
  scenarios: {
    book_same_slot: {
      executor: 'per-vu-iterations',
      vus: VUS,
      iterations: 1,
      maxDuration: '30s',
    },
  },
  thresholds: {
    slot_success: ['count==1'],
    slot_conflict: ['count==19'],
    checks: ['rate>0.99'],
  },
};

export function setup() {
  const token = login(__ENV.USERNAME || 'letan1');
  const date = nextWorkday(DAYS_AHEAD);

  const doctorsRes = http.get(`${BASE_URL}/doctors`);
  const doctors = safeJson(doctorsRes, 'data') || safeJson(doctorsRes) || [];
  const doctor = doctors[0];
  if (!doctor) {
    throw new Error('Khong lay duoc danh sach bac si tu GET /doctors');
  }

  const slotsRes = http.get(`${BASE_URL}/doctors/${doctor.id}/slots?date=${date}`);
  const slots = safeJson(slotsRes, 'data') || safeJson(slotsRes) || [];
  if (slots.length === 0) {
    throw new Error(`Bac si ${doctor.id} khong con slot trong ngay ${date}`);
  }

  const patientsRes = http.get(`${BASE_URL}/patients?page=1&limit=1`, authParams(token, 'setup_patients'));
  const patients = safeJson(patientsRes, 'data') || [];
  if (patients.length === 0) {
    throw new Error('Khong co benh nhan nao de dat lich, hay chay npm run seed:bulk truoc');
  }

  return {
    token,
    doctorId: doctor.id,
    date,
    startTime: slots[0].startTime,
    patientId: patients[0].id,
  };
}

export default function (data) {
  const payload = {
    doctorId: data.doctorId,
    patientId: data.patientId,
    appointmentDate: data.date,
    startTime: data.startTime,
    reason: MARKER,
  };

  const res = http.post(
    `${BASE_URL}/appointments`,
    JSON.stringify(payload),
    authParams(data.token, 'appointments_book'),
  );

  if (res.status === 201) {
    slotSuccess.add(1);
  } else if (res.status === 409) {
    slotConflict.add(1);
  } else {
    slotOther.add(1);
  }

  check(res, {
    'dat lich thanh cong hoac bi tu choi 409': (r) => r.status === 201 || r.status === 409,
  });
}

export function teardown(data) {
  const listRes = http.get(
    `${BASE_URL}/appointments?date=${data.date}&doctorId=${data.doctorId}`,
    authParams(data.token, 'teardown_list'),
  );
  const appointments = safeJson(listRes) || [];
  for (const appt of appointments) {
    if (typeof appt.reason === 'string' && appt.reason.indexOf(MARKER) === 0) {
      http.patch(
        `${BASE_URL}/appointments/${appt.id}/cancel`,
        JSON.stringify({ cancelReason: 'k6 NFR-03 cleanup' }),
        authParams(data.token, 'teardown_cancel'),
      );
    }
  }
}
