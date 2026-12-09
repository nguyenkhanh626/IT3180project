import 'reflect-metadata';
import { HttpStatus } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { PrescriptionStatus, Role } from '../src/common/enums';
import { ErrorCodes } from '../src/common/errors/error-codes';
import { InventoryService } from '../src/modules/inventory/inventory.service';

/** Mau nhan vien do chinh test tao ra, khong phu thuoc du lieu seed demo. */
interface StaffFixtures {
  specialtyId: string;
  pharmacistUserId: string;
  doctorUserId: string;
  doctorId: string;
}

describe('InventoryService PostgreSQL integration (TV5-03 & TV5-05)', () => {
  let dataSource: DataSource;
  let inventoryService: InventoryService;
  let staff!: StaffFixtures;

  const createdPatientIds: string[] = [];
  const createdMedicineIds: string[] = [];
  const createdPrescriptionIds: string[] = [];
  const createdRecordIds: string[] = [];
  const createdAppointmentIds: string[] = [];
  const createdInvoiceIds: string[] = [];
  // So thu tu tang dan, tranh trung UNIQUE (doctor_id, appointment_date, queue_number).
  let queueSequence = 0;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    dataSource = moduleRef.get(DataSource);
    inventoryService = moduleRef.get(InventoryService);

    // Idempotent: bang da co san thi khong lam gi.
    await dataSource.runMigrations();
    staff = await seedStaffFixtures(dataSource);
  });

  afterAll(async () => {
    // Don dep theo thu tu phu thuoc khoa ngoai de giu DB sach sau khi test
    if (createdPrescriptionIds.length > 0) {
      await dataSource.query(
        `DELETE FROM inventory_transactions WHERE reference_type = 'prescription' AND reference_id = ANY($1)`,
        [createdPrescriptionIds],
      );
      await dataSource.query(`DELETE FROM prescription_details WHERE prescription_id = ANY($1)`, [
        createdPrescriptionIds,
      ]);
      await dataSource.query(`DELETE FROM prescriptions WHERE id = ANY($1)`, [
        createdPrescriptionIds,
      ]);
    }
    if (createdInvoiceIds.length > 0) {
      await dataSource.query(`DELETE FROM invoice_details WHERE invoice_id = ANY($1)`, [
        createdInvoiceIds,
      ]);
      await dataSource.query(`DELETE FROM invoices WHERE id = ANY($1)`, [createdInvoiceIds]);
    }
    if (createdRecordIds.length > 0) {
      await dataSource.query(`DELETE FROM medical_records WHERE id = ANY($1)`, [createdRecordIds]);
    }
    if (createdAppointmentIds.length > 0) {
      await dataSource.query(`DELETE FROM appointments WHERE id = ANY($1)`, [createdAppointmentIds]);
    }
    if (createdPatientIds.length > 0) {
      await dataSource.query(`DELETE FROM patients WHERE id = ANY($1)`, [createdPatientIds]);
    }
    if (createdMedicineIds.length > 0) {
      await dataSource.query(
        `DELETE FROM inventory_transactions WHERE batch_id IN (SELECT id FROM medicine_batches WHERE medicine_id = ANY($1))`,
        [createdMedicineIds],
      );
      await dataSource.query(`DELETE FROM medicine_batches WHERE medicine_id = ANY($1)`, [
        createdMedicineIds,
      ]);
      await dataSource.query(`DELETE FROM medicines WHERE id = ANY($1)`, [createdMedicineIds]);
    }
    if (staff) {
      await dataSource.query(`DELETE FROM doctors WHERE id = $1`, [staff.doctorId]);
      await dataSource.query(`DELETE FROM users WHERE id = ANY($1)`, [
        [staff.pharmacistUserId, staff.doctorUserId],
      ]);
      await dataSource.query(`DELETE FROM specialties WHERE id = $1`, [staff.specialtyId]);
    }
    await dataSource.destroy();
  });

  async function seedTestVisit(options: { invoicePaid: boolean; prescribedQty: number }) {
    const pharmacistId = staff.pharmacistUserId;
    const doctorId = staff.doctorId;

    const patientId = randomUUID();
    const patientCode = `BN-TEST-${patientId.slice(0, 8)}`;
    await dataSource.query(
      `INSERT INTO patients (id, patient_code, full_name, gender) VALUES ($1, $2, 'Benh Nhan Test FEFO', 'male')`,
      [patientId, patientCode],
    );
    createdPatientIds.push(patientId);

    const medId = randomUUID();
    const medCode = `TEST-${medId.slice(0, 8).toUpperCase()}`;
    await dataSource.query(
      `INSERT INTO medicines (id, code, name, unit, price, min_stock, insurance_covered)
       VALUES ($1, $2, 'Thuoc Test FEFO', 'vien', 2000, 10, true)`,
      [medId, medCode],
    );
    createdMedicineIds.push(medId);

    const b1Id = randomUUID();
    const b2Id = randomUUID();
    await dataSource.query(
      `INSERT INTO medicine_batches (id, medicine_id, batch_no, expiry_date, import_price, quantity_initial, quantity_remaining)
       VALUES
         ($1, $3, 'LOT-EARLY', (CURRENT_DATE + INTERVAL '30 days')::date, 1000, 10, 8),
         ($2, $3, 'LOT-LATE', (CURRENT_DATE + INTERVAL '180 days')::date, 1100, 50, 50)`,
      [b1Id, b2Id, medId],
    );

    const apptId = randomUUID();
    queueSequence += 1;
    await dataSource.query(
      `INSERT INTO appointments (id, patient_id, doctor_id, appointment_date, source, status, queue_number)
       VALUES ($1, $2, $3, CURRENT_DATE, 'walk_in', 'completed', $4)`,
      [apptId, patientId, doctorId, 9000 + queueSequence],
    );
    createdAppointmentIds.push(apptId);

    const mrId = randomUUID();
    await dataSource.query(
      `INSERT INTO medical_records (id, appointment_id, patient_id, doctor_id, status, finalized_at)
       VALUES ($1, $2, $3, $4, 'finalized', now())`,
      [mrId, apptId, patientId, doctorId],
    );
    createdRecordIds.push(mrId);

    const presId = randomUUID();
    await dataSource.query(
      `INSERT INTO prescriptions (id, medical_record_id, doctor_id, status, issued_at)
       VALUES ($1, $2, $3, 'issued', now())`,
      [presId, mrId, doctorId],
    );
    createdPrescriptionIds.push(presId);

    await dataSource.query(
      `INSERT INTO prescription_details (id, prescription_id, medicine_id, quantity, unit_price)
       VALUES ($1, $2, $3, $4, 2000)`,
      [randomUUID(), presId, medId, options.prescribedQty],
    );

    const invId = randomUUID();
    const invCode = `HD-T-${invId.slice(0, 8).toUpperCase()}`;
    await dataSource.query(
      `INSERT INTO invoices (id, invoice_code, appointment_id, status, subtotal, insurance_amount, total_amount, paid_at)
       VALUES ($1, $2, $3, $4, 100000, 0, 100000, $5)`,
      [
        invId,
        invCode,
        apptId,
        options.invoicePaid ? 'paid' : 'issued',
        options.invoicePaid ? new Date() : null,
      ],
    );
    createdInvoiceIds.push(invId);

    return { pharmacistId, medId, b1Id, b2Id, presId };
  }

  it('rejects dispensing with 409 INVOICE_NOT_PAID when invoice is unpaid', async () => {
    const { pharmacistId, presId, b1Id, b2Id } = await seedTestVisit({
      invoicePaid: false,
      prescribedQty: 15,
    });

    await expect(inventoryService.dispensePrescription(presId, pharmacistId)).rejects.toMatchObject({
      code: ErrorCodes.INVOICE_NOT_PAID,
      httpStatus: HttpStatus.CONFLICT,
    });

    const batches = (await dataSource.query(
      `SELECT id, quantity_remaining AS "qty" FROM medicine_batches WHERE id = ANY($1) ORDER BY batch_no ASC`,
      [[b1Id, b2Id]],
    )) as Array<{ id: string; qty: number }>;
    expect(batches).toEqual([
      { id: b1Id, qty: 8 },
      { id: b2Id, qty: 50 },
    ]);
  });

  it('dispenses FEFO across two batches and allows only 1 winner under concurrent requests', async () => {
    const { pharmacistId, presId, b1Id, b2Id } = await seedTestVisit({
      invoicePaid: true,
      prescribedQty: 15,
    });

    const outcomes = await Promise.allSettled([
      inventoryService.dispensePrescription(presId, pharmacistId),
      inventoryService.dispensePrescription(presId, pharmacistId),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    const rejected = outcomes.filter((o) => o.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const winValue = (fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<InventoryService['dispensePrescription']>>>).value;
    expect(winValue.status).toBe(PrescriptionStatus.Dispensed);
    expect(winValue.items[0].batches.map((b) => ({ id: b.batchId, qty: b.qty }))).toEqual([
      { id: b1Id, qty: 8 },
      { id: b2Id, qty: 7 },
    ]);

    const batches = (await dataSource.query(
      `SELECT id, quantity_remaining AS "qty" FROM medicine_batches WHERE id = ANY($1) ORDER BY expiry_date ASC`,
      [[b1Id, b2Id]],
    )) as Array<{ id: string; qty: number }>;
    expect(batches).toEqual([
      { id: b1Id, qty: 0 },
      { id: b2Id, qty: 43 },
    ]);
  });
});

/**
 * Tao du lieu nhan vien toi thieu (chuyen khoa + duoc si + bac si) de test chay
 * doc lap, khong phu thuoc `npm run seed` (truoc day test doc SELECT ... LIMIT 1
 * tren bang doctors nen fail khi DB chua seed).
 */
async function seedStaffFixtures(ds: DataSource): Promise<StaffFixtures> {
  const runId = randomUUID().replace(/-/g, '').slice(0, 10);

  const specialtyId = randomUUID();
  await ds.query(
    `INSERT INTO specialties (id, name, description) VALUES ($1, $2, 'Du lieu test tich hop TV5')`,
    [specialtyId, `TV5 Test Specialty ${runId}`],
  );

  const pharmacistUserId = randomUUID();
  const doctorUserId = randomUUID();
  // Khong dang nhap trong test nen password_hash chi can thoa NOT NULL.
  await ds.query(
    `INSERT INTO users (id, username, password_hash, full_name, role)
     VALUES ($1, $2, 'e2e-not-used', 'Duoc Si Test TV5', $3),
            ($4, $5, 'e2e-not-used', 'Bac Si Test TV5', $6)`,
    [
      pharmacistUserId,
      `tv5_pharmacist_${runId}`,
      Role.Pharmacist,
      doctorUserId,
      `tv5_doctor_${runId}`,
      Role.Doctor,
    ],
  );

  const doctorId = randomUUID();
  await ds.query(
    `INSERT INTO doctors (id, user_id, specialty_id, license_number)
     VALUES ($1, $2, $3, $4)`,
    [doctorId, doctorUserId, specialtyId, `TV5-LIC-${runId}`],
  );

  return { specialtyId, pharmacistUserId, doctorUserId, doctorId };
}

