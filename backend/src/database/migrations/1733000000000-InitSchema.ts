import { MigrationInterface, QueryRunner } from 'typeorm';
import {
  AppointmentSource,
  AppointmentStatus,
  BloodType,
  Gender,
  InsuranceRate,
  InventoryReferenceType,
  InventoryTransactionType,
  InvoiceItemType,
  InvoiceStatus,
  MedicalRecordStatus,
  PaymentMethod,
  PrescriptionStatus,
  Role,
  ServiceOrderStatus,
  ServiceType,
} from '../../common/enums';

/**
 * Migration dau tien (TV1-02): tao du 20 bang theo muc 3.2 tai lieu thiet ke.
 *
 * Dem bang: muc 3.2 co 18 dong, trong do 2 dong gop doi
 * (prescriptions + prescription_details, invoices + invoice_details)
 * => 20 bang vat ly: users, refresh_tokens, specialties, doctors, doctor_schedules,
 * patients, services, appointments, icd10, medical_records, service_orders, medicines,
 * medicine_batches, inventory_transactions, prescriptions, prescription_details,
 * invoices, invoice_details, audit_logs, daily_counters.
 *
 * Quy uoc dat ten constraint (khop voi SnakeNamingStrategy + decorator trong entity):
 *   PK <table>_<cols>_pk | UNIQUE uq_<...> | INDEX ix_<...> | PARTIAL UNIQUE ux_<...>
 *   FOREIGN KEY fk_<table>_<column> | CHECK ck_<table>_<what>
 * => giu DB va metadata entity cung ten, han che diff la khi chay migration:generate.
 *
 * Cot tien: NUMERIC(12,0) + numericTransformer o tang entity (muc 6.1).
 * Cac cot enum luu varchar + CHECK sinh tu enum TS (mot nguon su that duy nhat).
 */
const strValues = (enumObject: object): string =>
  Object.values(enumObject)
    .filter((value): value is string => typeof value === 'string')
    .map((value) => `'${value}'`)
    .join(', ');

const numValues = (enumObject: object): string =>
  Object.values(enumObject)
    .filter((value): value is number => typeof value === 'number')
    .join(', ');

export class InitSchema1733000000000 implements MigrationInterface {
  name = 'InitSchema1733000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Tim kiem khong dau (TV1-07) can extension unaccent; ham f_unaccent() do
    // docker/db/init/01-extensions.sql tao san khi khoi tao volume.
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS unaccent');

    // 1. users
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "username" varchar(50) NOT NULL,
        "password_hash" varchar(100) NOT NULL,
        "full_name" varchar(150) NOT NULL,
        "email" varchar(150),
        "phone" varchar(20),
        "role" varchar(20) NOT NULL DEFAULT '${Role.Patient}',
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "users_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_users_username" UNIQUE ("username"),
        CONSTRAINT "uq_users_email" UNIQUE ("email"),
        CONSTRAINT "ck_users_role" CHECK ("role" IN (${strValues(Role)}))
      )
    `);

    // 2. refresh_tokens
    await queryRunner.query(`
      CREATE TABLE "refresh_tokens" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "token_hash" varchar(255) NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "revoked_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "refresh_tokens_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_refresh_tokens_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "fk_refresh_tokens_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "ix_refresh_tokens_user_id" ON "refresh_tokens" ("user_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "ix_refresh_tokens_expires_at" ON "refresh_tokens" ("expires_at")',
    );

    // 3. specialties
    await queryRunner.query(`
      CREATE TABLE "specialties" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(150) NOT NULL,
        "description" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "specialties_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_specialties_name" UNIQUE ("name")
      )
    `);

    // 4. doctors
    await queryRunner.query(`
      CREATE TABLE "doctors" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "specialty_id" uuid NOT NULL,
        "license_number" varchar(50) NOT NULL,
        "bio" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "doctors_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_doctors_user_id" UNIQUE ("user_id"),
        CONSTRAINT "uq_doctors_license_number" UNIQUE ("license_number"),
        CONSTRAINT "fk_doctors_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_doctors_specialty_id" FOREIGN KEY ("specialty_id")
          REFERENCES "specialties" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query('CREATE INDEX "ix_doctors_specialty_id" ON "doctors" ("specialty_id")');

    // 5. doctor_schedules
    await queryRunner.query(`
      CREATE TABLE "doctor_schedules" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "doctor_id" uuid NOT NULL,
        "weekday" smallint NOT NULL,
        "start_time" time NOT NULL,
        "end_time" time NOT NULL,
        "slot_minutes" smallint NOT NULL DEFAULT 30,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "doctor_schedules_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_doctor_schedules_doctor_weekday_start"
          UNIQUE ("doctor_id", "weekday", "start_time"),
        CONSTRAINT "fk_doctor_schedules_doctor_id" FOREIGN KEY ("doctor_id")
          REFERENCES "doctors" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "ck_doctor_schedules_weekday" CHECK ("weekday" BETWEEN 1 AND 7),
        CONSTRAINT "ck_doctor_schedules_slot_minutes" CHECK ("slot_minutes" > 0),
        CONSTRAINT "ck_doctor_schedules_time_range" CHECK ("start_time" < "end_time")
      )
    `);

    // 6. patients
    await queryRunner.query(`
      CREATE TABLE "patients" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "patient_code" varchar(20) NOT NULL,
        "user_id" uuid,
        "full_name" varchar(150) NOT NULL,
        "dob" date,
        "gender" varchar(10) NOT NULL DEFAULT '${Gender.Other}',
        "id_card" varchar(20),
        "phone" varchar(20),
        "address" text,
        "blood_type" varchar(5),
        "allergy_note" text,
        "insurance_code" varchar(30),
        "insurance_rate" smallint NOT NULL DEFAULT ${InsuranceRate.None},
        "insurance_expiry" date,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "patients_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_patients_patient_code" UNIQUE ("patient_code"),
        CONSTRAINT "uq_patients_id_card" UNIQUE ("id_card"),
        CONSTRAINT "uq_patients_user_id" UNIQUE ("user_id"),
        CONSTRAINT "fk_patients_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "ck_patients_gender" CHECK ("gender" IN (${strValues(Gender)})),
        CONSTRAINT "ck_patients_blood_type"
          CHECK ("blood_type" IS NULL OR "blood_type" IN (${strValues(BloodType)})),
        CONSTRAINT "ck_patients_insurance_rate"
          CHECK ("insurance_rate" IN (${numValues(InsuranceRate)}))
      )
    `);
    // UNIQUE(id_card) o tren da tao index phuc vu tim benh nhan theo CCCD (TV1-02).
    await queryRunner.query('CREATE INDEX "ix_patients_phone" ON "patients" ("phone")');

    // 7. services
    await queryRunner.query(`
      CREATE TABLE "services" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar(30) NOT NULL,
        "name" varchar(200) NOT NULL,
        "type" varchar(20) NOT NULL,
        "specialty_id" uuid NOT NULL,
        "price" numeric(12, 0) NOT NULL DEFAULT 0,
        "insurance_covered" boolean NOT NULL DEFAULT false,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "services_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_services_code" UNIQUE ("code"),
        CONSTRAINT "fk_services_specialty_id" FOREIGN KEY ("specialty_id")
          REFERENCES "specialties" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "ck_services_type" CHECK ("type" IN (${strValues(ServiceType)})),
        CONSTRAINT "ck_services_price" CHECK ("price" >= 0)
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "ix_services_specialty_id" ON "services" ("specialty_id")',
    );
    // Moi chuyen khoa chi co 1 dich vu loai consultation lam gia kham (muc 3.2).
    await queryRunner.query(`
      CREATE UNIQUE INDEX "ux_services_consultation_specialty"
        ON "services" ("specialty_id")
        WHERE "type" = '${ServiceType.Consultation}'
    `);

    // 8. icd10
    await queryRunner.query(`
      CREATE TABLE "icd10" (
        "code" varchar(10) NOT NULL,
        "name_vi" varchar(255) NOT NULL,
        CONSTRAINT "icd10_code_pk" PRIMARY KEY ("code")
      )
    `);

    // 9. appointments
    await queryRunner.query(`
      CREATE TABLE "appointments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "patient_id" uuid NOT NULL,
        "doctor_id" uuid NOT NULL,
        "appointment_date" date NOT NULL,
        "start_time" time,
        "end_time" time,
        "source" varchar(10) NOT NULL DEFAULT '${AppointmentSource.Online}',
        "status" varchar(20) NOT NULL DEFAULT '${AppointmentStatus.Pending}',
        "reason" text,
        "queue_number" integer,
        "checked_in_at" timestamptz,
        "cancel_reason" text,
        "created_by" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "appointments_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_appointments_doctor_date_queue"
          UNIQUE ("doctor_id", "appointment_date", "queue_number"),
        CONSTRAINT "fk_appointments_patient_id" FOREIGN KEY ("patient_id")
          REFERENCES "patients" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "fk_appointments_doctor_id" FOREIGN KEY ("doctor_id")
          REFERENCES "doctors" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "fk_appointments_created_by" FOREIGN KEY ("created_by")
          REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "ck_appointments_source" CHECK ("source" IN (${strValues(AppointmentSource)})),
        CONSTRAINT "ck_appointments_status" CHECK ("status" IN (${strValues(AppointmentStatus)})),
        CONSTRAINT "ck_appointments_queue_number"
          CHECK ("queue_number" IS NULL OR "queue_number" > 0),
        CONSTRAINT "ck_appointments_time_range" CHECK (
          "start_time" IS NULL OR "end_time" IS NULL OR "end_time" > "start_time"
        )
      )
    `);
    // BR-02: 1 slot cua 1 bac si chi co 1 lich hen dang hoat dong.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "ux_appointments_slot"
        ON "appointments" ("doctor_id", "appointment_date", "start_time")
        WHERE "status" NOT IN ('${AppointmentStatus.Cancelled}', '${AppointmentStatus.NoShow}')
          AND "start_time" IS NOT NULL
    `);
    await queryRunner.query(
      'CREATE INDEX "ix_appointments_date_status" ON "appointments" ("appointment_date", "status")',
    );
    await queryRunner.query(
      'CREATE INDEX "ix_appointments_patient_id" ON "appointments" ("patient_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "ix_appointments_doctor_id" ON "appointments" ("doctor_id")',
    );

    // 10. medical_records
    await queryRunner.query(`
      CREATE TABLE "medical_records" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "appointment_id" uuid NOT NULL,
        "patient_id" uuid NOT NULL,
        "doctor_id" uuid NOT NULL,
        "height_cm" numeric(5, 1),
        "weight_kg" numeric(5, 1),
        "bmi" numeric(4, 1),
        "temperature_c" numeric(3, 1),
        "heart_rate" smallint,
        "respiratory_rate" smallint,
        "systolic_bp" smallint,
        "diastolic_bp" smallint,
        "spo2" smallint,
        "symptoms" text,
        "medical_history" text,
        "icd10_code" varchar(10),
        "diagnosis_note" text,
        "conclusion" text,
        "status" varchar(20) NOT NULL DEFAULT '${MedicalRecordStatus.InProgress}',
        "finalized_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "medical_records_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_medical_records_appointment_id" UNIQUE ("appointment_id"),
        CONSTRAINT "fk_medical_records_appointment_id" FOREIGN KEY ("appointment_id")
          REFERENCES "appointments" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_medical_records_patient_id" FOREIGN KEY ("patient_id")
          REFERENCES "patients" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "fk_medical_records_doctor_id" FOREIGN KEY ("doctor_id")
          REFERENCES "doctors" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "fk_medical_records_icd10_code" FOREIGN KEY ("icd10_code")
          REFERENCES "icd10" ("code") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "ck_medical_records_status"
          CHECK ("status" IN (${strValues(MedicalRecordStatus)})),
        CONSTRAINT "ck_medical_records_bmi" CHECK ("bmi" IS NULL OR "bmi" > 0)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "ix_medical_records_patient_created"
        ON "medical_records" ("patient_id", "created_at")
    `);
    await queryRunner.query(
      'CREATE INDEX "ix_medical_records_status" ON "medical_records" ("status")',
    );

    // 11. service_orders
    await queryRunner.query(`
      CREATE TABLE "service_orders" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "medical_record_id" uuid NOT NULL,
        "service_id" uuid NOT NULL,
        "unit_price" numeric(12, 0) NOT NULL DEFAULT 0,
        "status" varchar(20) NOT NULL DEFAULT '${ServiceOrderStatus.Ordered}',
        "result_text" text,
        "performed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "service_orders_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "fk_service_orders_medical_record_id" FOREIGN KEY ("medical_record_id")
          REFERENCES "medical_records" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_service_orders_service_id" FOREIGN KEY ("service_id")
          REFERENCES "services" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "ck_service_orders_status"
          CHECK ("status" IN (${strValues(ServiceOrderStatus)})),
        CONSTRAINT "ck_service_orders_unit_price" CHECK ("unit_price" >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "ix_service_orders_medical_record_id"
        ON "service_orders" ("medical_record_id")
    `);

    // 12. medicines
    await queryRunner.query(`
      CREATE TABLE "medicines" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "code" varchar(30) NOT NULL,
        "name" varchar(200) NOT NULL,
        "active_ingredient" varchar(255),
        "unit" varchar(20) NOT NULL,
        "price" numeric(12, 0) NOT NULL DEFAULT 0,
        "min_stock" integer NOT NULL DEFAULT 0,
        "insurance_covered" boolean NOT NULL DEFAULT false,
        "manufacturer" varchar(150),
        "category" varchar(100),
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "medicines_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_medicines_code" UNIQUE ("code"),
        CONSTRAINT "ck_medicines_price" CHECK ("price" >= 0),
        CONSTRAINT "ck_medicines_min_stock" CHECK ("min_stock" >= 0)
      )
    `);
    await queryRunner.query('CREATE INDEX "ix_medicines_name" ON "medicines" ("name")');
    await queryRunner.query('CREATE INDEX "ix_medicines_is_active" ON "medicines" ("is_active")');

    // 13. medicine_batches
    await queryRunner.query(`
      CREATE TABLE "medicine_batches" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "medicine_id" uuid NOT NULL,
        "batch_no" varchar(50) NOT NULL,
        "expiry_date" date NOT NULL,
        "import_price" numeric(12, 0) NOT NULL DEFAULT 0,
        "quantity_initial" integer NOT NULL,
        "quantity_remaining" integer NOT NULL,
        "imported_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "medicine_batches_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_medicine_batches_medicine_batch_no" UNIQUE ("medicine_id", "batch_no"),
        CONSTRAINT "fk_medicine_batches_medicine_id" FOREIGN KEY ("medicine_id")
          REFERENCES "medicines" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "ck_medicine_batches_import_price" CHECK ("import_price" >= 0),
        CONSTRAINT "ck_medicine_batches_quantity_initial" CHECK ("quantity_initial" >= 0),
        CONSTRAINT "ck_medicine_batches_quantity_remaining"
          CHECK ("quantity_remaining" >= 0 AND "quantity_remaining" <= "quantity_initial")
      )
    `);
    // BR-11: truy van lo con hang, het han truoc (FEFO).
    await queryRunner.query(`
      CREATE INDEX "ix_medicine_batches_fefo"
        ON "medicine_batches" ("medicine_id", "expiry_date")
        WHERE "quantity_remaining" > 0
    `);

    // 14. inventory_transactions (chi them, khong sua/xoa)
    await queryRunner.query(`
      CREATE TABLE "inventory_transactions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "batch_id" uuid NOT NULL,
        "type" varchar(20) NOT NULL,
        "quantity" integer NOT NULL,
        "reference_type" varchar(30),
        "reference_id" uuid,
        "created_by" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "inventory_transactions_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "fk_inventory_transactions_batch_id" FOREIGN KEY ("batch_id")
          REFERENCES "medicine_batches" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "fk_inventory_transactions_created_by" FOREIGN KEY ("created_by")
          REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "ck_inventory_transactions_type"
          CHECK ("type" IN (${strValues(InventoryTransactionType)})),
        CONSTRAINT "ck_inventory_transactions_reference_type" CHECK (
          "reference_type" IS NULL
          OR "reference_type" IN (${strValues(InventoryReferenceType)})
        ),
        CONSTRAINT "ck_inventory_transactions_quantity" CHECK ("quantity" <> 0)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "ix_inventory_transactions_batch_id"
        ON "inventory_transactions" ("batch_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "ix_inventory_transactions_reference"
        ON "inventory_transactions" ("reference_type", "reference_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "ix_inventory_transactions_created_at"
        ON "inventory_transactions" ("created_at")
    `);

    // 15. prescriptions
    await queryRunner.query(`
      CREATE TABLE "prescriptions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "medical_record_id" uuid NOT NULL,
        "doctor_id" uuid,
        "status" varchar(20) NOT NULL DEFAULT '${PrescriptionStatus.Draft}',
        "note" text,
        "issued_at" timestamptz,
        "dispensed_by" uuid,
        "dispensed_at" timestamptz,
        "cancel_reason" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "prescriptions_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_prescriptions_medical_record_id" UNIQUE ("medical_record_id"),
        CONSTRAINT "fk_prescriptions_medical_record_id" FOREIGN KEY ("medical_record_id")
          REFERENCES "medical_records" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_prescriptions_doctor_id" FOREIGN KEY ("doctor_id")
          REFERENCES "doctors" ("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "fk_prescriptions_dispensed_by" FOREIGN KEY ("dispensed_by")
          REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "ck_prescriptions_status"
          CHECK ("status" IN (${strValues(PrescriptionStatus)}))
      )
    `);

    // 16. prescription_details
    await queryRunner.query(`
      CREATE TABLE "prescription_details" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "prescription_id" uuid NOT NULL,
        "medicine_id" uuid NOT NULL,
        "quantity" integer NOT NULL,
        "dosage" varchar(100),
        "usage_note" text,
        "unit_price" numeric(12, 0) NOT NULL DEFAULT 0,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "prescription_details_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_prescription_details_prescription_medicine"
          UNIQUE ("prescription_id", "medicine_id"),
        CONSTRAINT "fk_prescription_details_prescription_id"
          FOREIGN KEY ("prescription_id")
          REFERENCES "prescriptions" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "fk_prescription_details_medicine_id" FOREIGN KEY ("medicine_id")
          REFERENCES "medicines" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "ck_prescription_details_quantity" CHECK ("quantity" > 0),
        CONSTRAINT "ck_prescription_details_unit_price" CHECK ("unit_price" >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "ix_prescription_details_prescription_id"
        ON "prescription_details" ("prescription_id")
    `);

    // 17. invoices
    await queryRunner.query(`
      CREATE TABLE "invoices" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "invoice_code" varchar(20) NOT NULL,
        "appointment_id" uuid NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT '${InvoiceStatus.Issued}',
        "subtotal" numeric(12, 0) NOT NULL DEFAULT 0,
        "insurance_amount" numeric(12, 0) NOT NULL DEFAULT 0,
        "total_amount" numeric(12, 0) NOT NULL DEFAULT 0,
        "payment_method" varchar(10),
        "paid_at" timestamptz,
        "cashier_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "invoices_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "uq_invoices_invoice_code" UNIQUE ("invoice_code"),
        CONSTRAINT "fk_invoices_appointment_id" FOREIGN KEY ("appointment_id")
          REFERENCES "appointments" ("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "fk_invoices_cashier_id" FOREIGN KEY ("cashier_id")
          REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "ck_invoices_status" CHECK ("status" IN (${strValues(InvoiceStatus)})),
        CONSTRAINT "ck_invoices_payment_method" CHECK (
          "payment_method" IS NULL OR "payment_method" IN (${strValues(PaymentMethod)})
        ),
        CONSTRAINT "ck_invoices_amount" CHECK (
          "subtotal" >= 0 AND "insurance_amount" >= 0 AND "total_amount" >= 0
        )
      )
    `);
    // Moi luot kham chi co 1 hoa don chua huy.
    await queryRunner.query(`
      CREATE UNIQUE INDEX "ux_invoices_active_appointment"
        ON "invoices" ("appointment_id")
        WHERE "status" <> '${InvoiceStatus.Cancelled}'
    `);
    await queryRunner.query('CREATE INDEX "ix_invoices_status" ON "invoices" ("status")');
    await queryRunner.query('CREATE INDEX "ix_invoices_paid_at" ON "invoices" ("paid_at")');
    await queryRunner.query(
      'CREATE INDEX "ix_invoices_appointment_id" ON "invoices" ("appointment_id")',
    );

    // 18. invoice_details
    await queryRunner.query(`
      CREATE TABLE "invoice_details" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "invoice_id" uuid NOT NULL,
        "item_type" varchar(20) NOT NULL,
        "ref_id" uuid,
        "item_name" varchar(255) NOT NULL,
        "quantity" integer NOT NULL,
        "unit_price" numeric(12, 0) NOT NULL DEFAULT 0,
        "insurance_amount" numeric(12, 0) NOT NULL DEFAULT 0,
        "amount" numeric(12, 0) NOT NULL DEFAULT 0,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "invoice_details_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "fk_invoice_details_invoice_id" FOREIGN KEY ("invoice_id")
          REFERENCES "invoices" ("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "ck_invoice_details_item_type"
          CHECK ("item_type" IN (${strValues(InvoiceItemType)})),
        CONSTRAINT "ck_invoice_details_quantity" CHECK ("quantity" > 0),
        CONSTRAINT "ck_invoice_details_amount" CHECK (
          "unit_price" >= 0 AND "insurance_amount" >= 0 AND "amount" >= 0
        )
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "ix_invoice_details_invoice_id" ON "invoice_details" ("invoice_id")
    `);

    // 19. audit_logs (chi them)
    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid,
        "action" varchar(50) NOT NULL,
        "entity" varchar(50) NOT NULL,
        "entity_id" varchar(64),
        "before" jsonb,
        "after" jsonb,
        "ip" inet,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "audit_logs_id_pk" PRIMARY KEY ("id"),
        CONSTRAINT "fk_audit_logs_user_id" FOREIGN KEY ("user_id")
          REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      'CREATE INDEX "ix_audit_logs_entity" ON "audit_logs" ("entity", "entity_id")',
    );
    await queryRunner.query(
      'CREATE INDEX "ix_audit_logs_created_at" ON "audit_logs" ("created_at")',
    );
    await queryRunner.query('CREATE INDEX "ix_audit_logs_user_id" ON "audit_logs" ("user_id")');

    // 20. daily_counters (bo dem theo ngay cho BR-05/BR-06)
    await queryRunner.query(`
      CREATE TABLE "daily_counters" (
        "date" date NOT NULL,
        "key" varchar(100) NOT NULL,
        "value" integer NOT NULL DEFAULT 0,
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "daily_counters_date_key_pk" PRIMARY KEY ("date", "key"),
        CONSTRAINT "ck_daily_counters_value" CHECK ("value" >= 0)
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Xoa theo thu tu nguoc lai de khong vi pham khoa ngoai.
    // Khong xoa extension unaccent vi day la tai nguyen dung chung cua database.
    const tables = [
      'daily_counters',
      'audit_logs',
      'invoice_details',
      'invoices',
      'prescription_details',
      'prescriptions',
      'inventory_transactions',
      'medicine_batches',
      'medicines',
      'service_orders',
      'medical_records',
      'appointments',
      'patients',
      'doctor_schedules',
      'doctors',
      'services',
      'icd10',
      'specialties',
      'refresh_tokens',
      'users',
    ];

    for (const table of tables) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}"`);
    }
  }
}
