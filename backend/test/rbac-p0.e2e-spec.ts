import 'reflect-metadata';

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Role } from '../src/common/enums';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';

type HttpMethod = 'get' | 'post' | 'patch' | 'put';

interface EndpointSpec {
  method: HttpMethod;
  path: string;
  forbiddenRoles: Role[];
}

interface SeedIds {
  specialty: string;
  service: string;
  medicine: string;
  adminUser: string;
  receptionistUser: string;
  pharmacistUser: string;
  doctorAUser: string;
  doctorBUser: string;
  patientAUser: string;
  patientBUser: string;
  doctorProfileA: string;
  doctorProfileB: string;
  patientProfileA: string;
  patientProfileB: string;
  apptA: string;
  apptB: string;
  recordA: string;
  recordB: string;
  rxA: string;
  rxB: string;
  rxDetailA: string;
  rxDetailB: string;
  invoiceA: string;
  invoiceB: string;
}

interface SeedTokens {
  admin: string;
  receptionist: string;
  pharmacist: string;
  doctorA: string;
  doctorB: string;
  patientA: string;
  patientB: string;
}

interface SeedResult {
  ids: SeedIds;
  tokens: SeedTokens;
}

const ROLES_NOT_ADMIN = [Role.Receptionist, Role.Doctor, Role.Pharmacist, Role.Patient];

/**
 * Ma tran endpoint P0 dang co API that trong backend (xem docs/tv1.md TV1-09:
 * "Lam khi cac module da co API").
 *
 * Cac endpoint da co trong docs/thiet-ke.md nhung CHUA co controller/service se
 * duoc bo sung vao day ngay khi module tuong ung merge (neu them som se nhan 404
 * thay vi 401/403, lam sai lech ket qua):
 *   - Catalog:  POST /api/specialties, PATCH /api/specialties/:id,
 *               POST /api/services, PATCH /api/services/:id                (chua co CatalogController)
 *   - TV4:      POST/GET/PATCH /api/medical-records..., PUT /api/medical-records/:id/prescription,
 *               GET /api/prescriptions, GET /api/prescriptions/:id         (chua co MedicalRecords/Prescriptions controller)
 */
const PROTECTED_ENDPOINTS: EndpointSpec[] = [
  { method: 'get', path: '/api/auth/me', forbiddenRoles: [] },
  { method: 'get', path: '/api/users', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'get', path: '/api/users/{user}', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'post', path: '/api/users', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'patch', path: '/api/users/{user}', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'post', path: '/api/users/{user}/reset-password', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'post', path: '/api/doctors', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'patch', path: '/api/doctors/{doctor}', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'put', path: '/api/doctors/{doctor}/schedules', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'post', path: '/api/appointments', forbiddenRoles: [Role.Doctor, Role.Pharmacist] },
  { method: 'get', path: '/api/appointments', forbiddenRoles: [Role.Pharmacist] },
  {
    method: 'patch',
    path: '/api/appointments/{appt}/confirm',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'patch',
    path: '/api/appointments/{appt}/cancel',
    forbiddenRoles: [Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'patch',
    path: '/api/appointments/{appt}/check-in',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'patch',
    path: '/api/appointments/{appt}/no-show',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'post',
    path: '/api/appointments/walk-in',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  { method: 'get', path: '/api/patients', forbiddenRoles: [Role.Pharmacist, Role.Patient] },
  {
    method: 'get',
    path: '/api/patients/{patient}/history',
    forbiddenRoles: [Role.Receptionist, Role.Pharmacist],
  },
  { method: 'get', path: '/api/patients/{patient}', forbiddenRoles: [Role.Pharmacist] },
  {
    method: 'post',
    path: '/api/patients',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'post',
    path: '/api/patients/link',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'patch',
    path: '/api/patients/{patient}',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  // TV4 (medical-records / prescriptions list + detail) chua co API: xem chu thich
  // o dau PROTECTED_ENDPOINTS. Endpoint dispense da co trong DispenseController.
  {
    method: 'post',
    path: '/api/prescriptions/{rx}/dispense',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Doctor, Role.Patient],
  },
  {
    method: 'get',
    path: '/api/medicines',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Patient],
  },
  {
    method: 'get',
    path: '/api/medicines/categories',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Patient],
  },
  {
    method: 'get',
    path: '/api/medicines/{medicine}',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Patient],
  },
  {
    method: 'post',
    path: '/api/medicines',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Doctor, Role.Patient],
  },
  {
    method: 'patch',
    path: '/api/medicines/{medicine}',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Doctor, Role.Patient],
  },
  {
    method: 'get',
    path: '/api/medicines/{medicine}/batches',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Doctor, Role.Patient],
  },
  {
    method: 'post',
    path: '/api/inventory/import',
    forbiddenRoles: [Role.Admin, Role.Receptionist, Role.Doctor, Role.Patient],
  },
  {
    method: 'get',
    path: '/api/inventory/alerts',
    forbiddenRoles: [Role.Receptionist, Role.Doctor, Role.Patient],
  },
  {
    method: 'get',
    path: '/api/invoices',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'get',
    path: '/api/invoices/{invoice}',
    forbiddenRoles: [Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'post',
    path: '/api/invoices/{invoice}/pay',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  {
    method: 'post',
    path: '/api/invoices/{invoice}/cancel',
    forbiddenRoles: [Role.Patient, Role.Doctor, Role.Pharmacist],
  },
  { method: 'get', path: '/api/reports/revenue', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'get', path: '/api/reports/top-medicines', forbiddenRoles: ROLES_NOT_ADMIN },
  { method: 'get', path: '/api/audit-logs', forbiddenRoles: ROLES_NOT_ADMIN },
];
interface TokenUser {
  id: string;
  role: Role;
  patientId?: string;
  username?: string;
}

function signToken(jwtService: JwtService, user: TokenUser): Promise<string> {
  return jwtService.signAsync(
    { sub: user.id, role: user.role, patientId: user.patientId, username: user.username },
    { expiresIn: '15m' },
  );
}

async function seedData(dataSource: DataSource, jwtService: JwtService): Promise<SeedResult> {
  const passwordHash = await bcrypt.hash('RbacTest@123', 10);

  const ids: SeedIds = {
    specialty: randomUUID(),
    service: randomUUID(),
    medicine: randomUUID(),
    adminUser: randomUUID(),
    receptionistUser: randomUUID(),
    pharmacistUser: randomUUID(),
    doctorAUser: randomUUID(),
    doctorBUser: randomUUID(),
    patientAUser: randomUUID(),
    patientBUser: randomUUID(),
    doctorProfileA: randomUUID(),
    doctorProfileB: randomUUID(),
    patientProfileA: randomUUID(),
    patientProfileB: randomUUID(),
    apptA: randomUUID(),
    apptB: randomUUID(),
    recordA: randomUUID(),
    recordB: randomUUID(),
    rxA: randomUUID(),
    rxB: randomUUID(),
    rxDetailA: randomUUID(),
    rxDetailB: randomUUID(),
    invoiceA: randomUUID(),
    invoiceB: randomUUID(),
  };

  // Hau to duy nhat theo lan chay de tranh trung UNIQUE neu lan truoc bi crash
  // truoc khi afterAll don dep. Moi gia tri van <= gioi han varchar tuong ung.
  const RUN = ids.specialty.slice(0, 8);

  await dataSource.query(
    `INSERT INTO specialties (id, name, description, is_active)
     VALUES ($1, 'RBAC Test Specialty ${RUN}', 'Du lieu test phan quyen TV1-09', true)`,
    [ids.specialty],
  );

  const userRows: Array<[string, string, Role]> = [
    [ids.adminUser, `rbac_test_admin_${RUN}`, Role.Admin],
    [ids.receptionistUser, `rbac_test_receptionist_${RUN}`, Role.Receptionist],
    [ids.pharmacistUser, `rbac_test_pharmacist_${RUN}`, Role.Pharmacist],
    [ids.doctorAUser, `rbac_test_doctor_a_${RUN}`, Role.Doctor],
    [ids.doctorBUser, `rbac_test_doctor_b_${RUN}`, Role.Doctor],
    [ids.patientAUser, `rbac_test_patient_a_${RUN}`, Role.Patient],
    [ids.patientBUser, `rbac_test_patient_b_${RUN}`, Role.Patient],
  ];

  for (const [id, username, role] of userRows) {
    await dataSource.query(
      `INSERT INTO users (id, username, password_hash, full_name, email, phone, role, is_active)
       VALUES ($1, $2, $3, $4, $5, NULL, $6, true)`,
      [id, username, passwordHash, `RBAC Test ${role}`, `${username}@rbac.test`, role],
    );
  }

  await dataSource.query(
    `INSERT INTO doctors (id, user_id, specialty_id, license_number, bio)
     VALUES ($1, $2, $3, 'RBAC-LIC-A-${RUN}', NULL)`,
    [ids.doctorProfileA, ids.doctorAUser, ids.specialty],
  );
  await dataSource.query(
    `INSERT INTO doctors (id, user_id, specialty_id, license_number, bio)
     VALUES ($1, $2, $3, 'RBAC-LIC-B-${RUN}', NULL)`,
    [ids.doctorProfileB, ids.doctorBUser, ids.specialty],
  );

  await dataSource.query(
    `INSERT INTO patients (id, patient_code, user_id, full_name, gender, insurance_rate)
     VALUES ($1, 'BN-RBAC-A-${RUN}', $2, 'RBAC Patient A', 'male', 0)`,
    [ids.patientProfileA, ids.patientAUser],
  );
  await dataSource.query(
    `INSERT INTO patients (id, patient_code, user_id, full_name, gender, insurance_rate)
     VALUES ($1, 'BN-RBAC-B-${RUN}', $2, 'RBAC Patient B', 'female', 0)`,
    [ids.patientProfileB, ids.patientBUser],
  );

  await dataSource.query(
    `INSERT INTO medicines (id, code, name, unit, price, min_stock, insurance_covered, is_active)
     VALUES ($1, 'RBAC-MED-${RUN}', 'RBAC Test Medicine', 'vien', 1000, 10, false, true)`,
    [ids.medicine],
  );

  await dataSource.query(
    `INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, source, status)
     VALUES ($1, $2, $3, (CURRENT_DATE + 1), 'online', 'pending')`,
    [ids.apptA, ids.patientProfileA, ids.doctorProfileA],
  );
  await dataSource.query(
    `INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, source, status)
     VALUES ($1, $2, $3, (CURRENT_DATE + 1), 'online', 'pending')`,
    [ids.apptB, ids.patientProfileB, ids.doctorProfileB],
  );

  await dataSource.query(
    `INSERT INTO medical_records (id, appointment_id, patient_id, doctor_id, status)
     VALUES ($1, $2, $3, $4, 'in_progress')`,
    [ids.recordA, ids.apptA, ids.patientProfileA, ids.doctorProfileA],
  );
  await dataSource.query(
    `INSERT INTO medical_records (id, appointment_id, patient_id, doctor_id, status)
     VALUES ($1, $2, $3, $4, 'in_progress')`,
    [ids.recordB, ids.apptB, ids.patientProfileB, ids.doctorProfileB],
  );

  await dataSource.query(
    `INSERT INTO prescriptions (id, medical_record_id, doctor_id, status, issued_at)
     VALUES ($1, $2, $3, 'issued', now())`,
    [ids.rxA, ids.recordA, ids.doctorProfileA],
  );
  await dataSource.query(
    `INSERT INTO prescriptions (id, medical_record_id, doctor_id, status, issued_at)
     VALUES ($1, $2, $3, 'issued', now())`,
    [ids.rxB, ids.recordB, ids.doctorProfileB],
  );

  await dataSource.query(
    `INSERT INTO prescription_details (id, prescription_id, medicine_id, quantity, unit_price)
     VALUES ($1, $2, $3, 2, 1000)`,
    [ids.rxDetailA, ids.rxA, ids.medicine],
  );
  await dataSource.query(
    `INSERT INTO prescription_details (id, prescription_id, medicine_id, quantity, unit_price)
     VALUES ($1, $2, $3, 2, 1000)`,
    [ids.rxDetailB, ids.rxB, ids.medicine],
  );

  await dataSource.query(
    `INSERT INTO invoices (id, invoice_code, appointment_id, status, subtotal, insurance_amount, total_amount)
     VALUES ($1, 'HD-RBAC-A-${RUN}', $2, 'issued', 1000, 0, 1000)`,
    [ids.invoiceA, ids.apptA],
  );
  await dataSource.query(
    `INSERT INTO invoices (id, invoice_code, appointment_id, status, subtotal, insurance_amount, total_amount)
     VALUES ($1, 'HD-RBAC-B-${RUN}', $2, 'issued', 1000, 0, 1000)`,
    [ids.invoiceB, ids.apptB],
  );

  const tokens: SeedTokens = {
    admin: await signToken(jwtService, {
      id: ids.adminUser,
      role: Role.Admin,
      username: 'rbac_test_admin',
    }),
    receptionist: await signToken(jwtService, {
      id: ids.receptionistUser,
      role: Role.Receptionist,
      username: 'rbac_test_receptionist',
    }),
    pharmacist: await signToken(jwtService, {
      id: ids.pharmacistUser,
      role: Role.Pharmacist,
      username: 'rbac_test_pharmacist',
    }),
    doctorA: await signToken(jwtService, {
      id: ids.doctorAUser,
      role: Role.Doctor,
      username: 'rbac_test_doctor_a',
    }),
    doctorB: await signToken(jwtService, {
      id: ids.doctorBUser,
      role: Role.Doctor,
      username: 'rbac_test_doctor_b',
    }),
    patientA: await signToken(jwtService, {
      id: ids.patientAUser,
      role: Role.Patient,
      patientId: ids.patientProfileA,
      username: 'rbac_test_patient_a',
    }),
    patientB: await signToken(jwtService, {
      id: ids.patientBUser,
      role: Role.Patient,
      patientId: ids.patientProfileB,
      username: 'rbac_test_patient_b',
    }),
  };

  return { ids, tokens };
}

async function cleanupData(dataSource: DataSource, ids: SeedIds): Promise<void> {
  await dataSource.query(`DELETE FROM prescription_details WHERE id = ANY($1)`, [
    [ids.rxDetailA, ids.rxDetailB],
  ]);
  await dataSource.query(`DELETE FROM prescriptions WHERE id = ANY($1)`, [[ids.rxA, ids.rxB]]);
  await dataSource.query(`DELETE FROM invoices WHERE id = ANY($1)`, [[ids.invoiceA, ids.invoiceB]]);
  await dataSource.query(`DELETE FROM medical_records WHERE id = ANY($1)`, [
    [ids.recordA, ids.recordB],
  ]);
  await dataSource.query(`DELETE FROM appointments WHERE id = ANY($1)`, [[ids.apptA, ids.apptB]]);
  await dataSource.query(`DELETE FROM patients WHERE id = ANY($1)`, [
    [ids.patientProfileA, ids.patientProfileB],
  ]);
  await dataSource.query(`DELETE FROM doctors WHERE id = ANY($1)`, [
    [ids.doctorProfileA, ids.doctorProfileB],
  ]);
  await dataSource.query(`DELETE FROM specialties WHERE id = $1`, [ids.specialty]);
  await dataSource.query(`DELETE FROM medicines WHERE id = $1`, [ids.medicine]);
  await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [
    [
      ids.adminUser,
      ids.receptionistUser,
      ids.pharmacistUser,
      ids.doctorAUser,
      ids.doctorBUser,
      ids.patientAUser,
      ids.patientBUser,
    ],
  ]);
}

function placeholderMap(ids: SeedIds): Record<string, string> {
  return {
    specialty: ids.specialty,
    service: ids.service,
    medicine: ids.medicine,
    user: ids.adminUser,
    doctor: ids.doctorProfileA,
    appt: ids.apptA,
    patient: ids.patientProfileA,
    record: ids.recordA,
    rx: ids.rxA,
    invoice: ids.invoiceA,
  };
}

function resolvePath(path: string, ids: SeedIds): string {
  const map = placeholderMap(ids);
  return path.replace(/\{(\w+)\}/g, (match, key: string) => map[key] ?? match);
}
describe('RBAC & Ownership P0 (TV1-09)', () => {
  let app!: INestApplication;
  let dataSource!: DataSource;
  let jwtService!: JwtService;
  let server: any;
  let seed!: SeedResult;
  let tokensByRole!: Record<Role, string>;

  function callMethod(agent: any, method: HttpMethod, path: string): any {
    switch (method) {
      case 'post':
        return agent.post(path);
      case 'patch':
        return agent.patch(path);
      case 'put':
        return agent.put(path);
      default:
        return agent.get(path);
    }
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    dataSource = moduleRef.get(DataSource);
    jwtService = moduleRef.get(JwtService);

    await dataSource.runMigrations();
    seed = await seedData(dataSource, jwtService);

    tokensByRole = {
      [Role.Admin]: seed.tokens.admin,
      [Role.Receptionist]: seed.tokens.receptionist,
      [Role.Doctor]: seed.tokens.doctorA,
      [Role.Pharmacist]: seed.tokens.pharmacist,
      [Role.Patient]: seed.tokens.patientA,
    };

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    if (seed) {
      await cleanupData(dataSource, seed.ids);
    }
    if (app) {
      await app.close();
    }
  });

  describe('Sanity: token va du lieu hop le', () => {
    it('admin GET /api/users = 200', async () => {
      await request(server)
        .get('/api/users')
        .set('Authorization', `Bearer ${seed.tokens.admin}`)
        .expect(200);
    });

    it('benh nhan A xem ho so cua minh = 200', async () => {
      await request(server)
        .get(`/api/patients/${seed.ids.patientProfileA}`)
        .set('Authorization', `Bearer ${seed.tokens.patientA}`)
        .expect(200);
    });

    it('GET /api/auth/me (admin) = 200', async () => {
      await request(server)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${seed.tokens.admin}`)
        .expect(200);
    });

    it('route @Public: GET /api/health khong can token = 200', async () => {
      await request(server).get('/api/health').expect(200);
    });

    it('route @Public: GET /api/doctors khong can token = 200', async () => {
      await request(server).get('/api/doctors').expect(200);
    });
  });

  describe('401: thieu token hoac token khong hop le', () => {
    for (const endpoint of PROTECTED_ENDPOINTS) {
      it(`${endpoint.method.toUpperCase()} ${endpoint.path} thieu token = 401`, async () => {
        const path = resolvePath(endpoint.path, seed.ids);
        await callMethod(request(server), endpoint.method, path).expect(401);
      });

      it(`${endpoint.method.toUpperCase()} ${endpoint.path} token sai = 401`, async () => {
        const path = resolvePath(endpoint.path, seed.ids);
        await callMethod(request(server), endpoint.method, path)
          .set('Authorization', 'Bearer token.khong.hop.le')
          .expect(401);
      });
    }
  });

  describe('403: ma tran vai tro khong duoc phep', () => {
    for (const endpoint of PROTECTED_ENDPOINTS) {
      for (const role of endpoint.forbiddenRoles) {
        it(`${endpoint.method.toUpperCase()} ${endpoint.path} = 403 cho ${role}`, async () => {
          const path = resolvePath(endpoint.path, seed.ids);
          let req = callMethod(request(server), endpoint.method, path).set(
            'Authorization',
            `Bearer ${tokensByRole[role]}`,
          );
          if (endpoint.method !== 'get') {
            req = req.send({});
          }
          await req.expect(403);
        });
      }
    }
  });

  // Ownership cho medical-records/prescriptions (TV4) se duoc bo sung khi module co API:
  // hien tai GET /api/medical-records/:id va GET /api/prescriptions/:id chua ton tai (404).
  describe('Ownership (BR-16 / NFR-05): benh nhan A khong doc duoc du lieu benh nhan B', () => {
    const authA = (): { Authorization: string } => ({
      Authorization: `Bearer ${seed.tokens.patientA}`,
    });

    it('GET /api/patients/:idB = 403', async () => {
      await request(server)
        .get(`/api/patients/${seed.ids.patientProfileB}`)
        .set(authA())
        .expect(403);
    });

    it('GET /api/patients/:idB/history = 403', async () => {
      await request(server)
        .get(`/api/patients/${seed.ids.patientProfileB}/history`)
        .set(authA())
        .expect(403);
    });

    it('GET /api/invoices/:invoiceIdB = 403', async () => {
      await request(server)
        .get(`/api/invoices/${seed.ids.invoiceB}`)
        .set(authA())
        .expect(403);
    });

    it('PATCH /api/appointments/:apptIdB/cancel = 403', async () => {
      await request(server)
        .patch(`/api/appointments/${seed.ids.apptB}/cancel`)
        .set(authA())
        .send({ cancelReason: 'Kiem tra quyen so huu' })
        .expect(403);
    });
  });
});