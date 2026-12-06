import { DataSource } from 'typeorm';
import { BloodType, Gender, InsuranceRate } from '../../common/enums';
import { Patient } from '../../modules/patients/entities/patient.entity';

const SEED_DATE = '20260101';

const FIRST_NAMES = [
  'Nguyễn Văn',
  'Trần Thị',
  'Lê Hoàng',
  'Phạm Minh',
  'Hoàng Thị',
  'Vũ Đức',
  'Đặng Thu',
  'Bùi Quang',
  'Đỗ Ngọc',
  'Ngô Thanh',
];

const GIVEN_NAMES = [
  'An',
  'Bình',
  'Châu',
  'Dũng',
  'Hà',
  'Hùng',
  'Khánh',
  'Lan',
  'Minh',
  'Ngọc',
  'Phúc',
  'Quân',
  'Thảo',
  'Trang',
  'Tuấn',
];

const BLOOD_TYPES: BloodType[] = [
  BloodType.APositive,
  BloodType.BPositive,
  BloodType.OPositive,
  BloodType.ABPositive,
  BloodType.ONegative,
];

const INSURANCE_RATES: InsuranceRate[] = [
  InsuranceRate.None,
  InsuranceRate.Rate80,
  InsuranceRate.Rate95,
  InsuranceRate.Rate100,
];

/**
 * Seed 50 ho so benh nhan (TV3-01):
 * - Bo sung thong tin BHYT/ten tieng Viet cho 10 ho so da lien ket bn01..bn10.
 * - Tao them 40 ho so chua lien ket tai khoan (tong 50), du cac muc BHYT 0/80/95/100 va the het han.
 */
export async function seed(dataSource: DataSource): Promise<void> {
  const patientRepo = dataSource.getRepository(Patient);

  let updatedLinked = 0;
  let createdUnlinked = 0;

  for (let i = 1; i <= 10; i += 1) {
    const patientCode = `BN-${SEED_DATE}-${String(i).padStart(4, '0')}`;
    const existing = await patientRepo.findOne({ where: { patientCode } });
    if (!existing) {
      continue;
    }

    const rate = INSURANCE_RATES[i % INSURANCE_RATES.length];
    const isExpired = i === 4 || i === 8;
    const fullName =
      i === 1
        ? 'Nguyễn Văn An'
        : `${FIRST_NAMES[(i - 1) % FIRST_NAMES.length]} ${GIVEN_NAMES[(i - 1) % GIVEN_NAMES.length]}`;

    existing.fullName = fullName;
    existing.address = `${10 + i} Giải Phóng, Hai Bà Trưng, Hà Nội`;
    existing.bloodType = BLOOD_TYPES[i % BLOOD_TYPES.length];
    existing.allergyNote = i % 3 === 0 ? 'Dị ứng Penicillin' : null;
    existing.insuranceRate = rate;
    existing.insuranceCode =
      rate === InsuranceRate.None ? null : `DN401012345${String(i).padStart(4, '0')}`;
    existing.insuranceExpiry =
      rate === InsuranceRate.None ? null : isExpired ? '2025-12-31' : '2030-12-31';

    await patientRepo.save(existing);
    updatedLinked += 1;
  }

  for (let i = 11; i <= 50; i += 1) {
    const patientCode = `BN-${SEED_DATE}-${String(i).padStart(4, '0')}`;
    const idCard = `0792000${String(i).padStart(5, '0')}`;
    const existing = await patientRepo.findOne({
      where: [{ patientCode }, { idCard }],
    });
    if (existing) {
      continue;
    }

    const rate = INSURANCE_RATES[i % INSURANCE_RATES.length];
    const isExpired = i % 7 === 0;
    const gender = i % 5 === 0 ? Gender.Other : i % 2 === 0 ? Gender.Female : Gender.Male;
    const birthYear = 1960 + (i % 42);
    const birthMonth = String((i % 12) + 1).padStart(2, '0');
    const birthDay = String((i % 28) + 1).padStart(2, '0');

    const first = FIRST_NAMES[(i - 1) % FIRST_NAMES.length];
    const given = GIVEN_NAMES[(i - 1) % GIVEN_NAMES.length];

    const patient = patientRepo.create({
      patientCode,
      userId: null,
      fullName: `${first} ${given}`,
      dob: `${birthYear}-${birthMonth}-${birthDay}`,
      gender,
      idCard,
      phone: `09130000${String(i).padStart(2, '0')}`,
      address: `${i} Đại Cồ Việt, Hai Bà Trưng, Hà Nội`,
      bloodType: BLOOD_TYPES[i % BLOOD_TYPES.length],
      allergyNote: i % 6 === 0 ? 'Dị ứng hải sản' : null,
      insuranceCode:
        rate === InsuranceRate.None ? null : `DN401012345${String(i).padStart(4, '0')}`,
      insuranceRate: rate,
      insuranceExpiry: rate === InsuranceRate.None ? null : isExpired ? '2025-12-31' : '2029-12-31',
    });

    await patientRepo.save(patient);
    createdUnlinked += 1;
  }

  console.log(
    `[04-patients] Cap nhat ${updatedLinked} ho so lien ket, tao moi ${createdUnlinked} ho so benh nhan.`,
  );
}
