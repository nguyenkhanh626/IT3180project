import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { Gender, InsuranceRate, Role } from '../../common/enums';
import { Patient } from '../../modules/patients/entities/patient.entity';
import { User } from '../../modules/users/entities/user.entity';

/** Mat khau chung cho moi tai khoan demo (muc 6.2). */
export const DEMO_PASSWORD = 'Demo@123';
const BCRYPT_COST = 10;
// Ngay co dinh de sinh ma BN dang BN-YYYYMMDD-XXXX on dinh giua cac lan seed.
const SEED_DATE = '20260101';

interface PatientSeed {
  gender: Gender;
  dob: string;
  idCard: string;
  phone: string;
}

interface AccountSeed {
  username: string;
  fullName: string;
  role: Role;
  email: string;
  phone: string;
  patient?: PatientSeed;
}

function buildAccounts(): AccountSeed[] {
  const accounts: AccountSeed[] = [
    {
      username: 'admin',
      fullName: 'Quan tri vien',
      role: Role.Admin,
      email: 'admin@hospital.local',
      phone: '0900000001',
    },
    {
      username: 'letan1',
      fullName: 'Le tan Mot',
      role: Role.Receptionist,
      email: 'letan1@hospital.local',
      phone: '0900000002',
    },
    {
      username: 'letan2',
      fullName: 'Le tan Hai',
      role: Role.Receptionist,
      email: 'letan2@hospital.local',
      phone: '0900000003',
    },
    {
      username: 'duoc1',
      fullName: 'Duoc si Mot',
      role: Role.Pharmacist,
      email: 'duoc1@hospital.local',
      phone: '0900000004',
    },
    {
      username: 'duoc2',
      fullName: 'Duoc si Hai',
      role: Role.Pharmacist,
      email: 'duoc2@hospital.local',
      phone: '0900000005',
    },
  ];

  for (let i = 1; i <= 20; i += 1) {
    const n = String(i).padStart(2, '0');
    accounts.push({
      username: `bs${n}`,
      fullName: `Bac si ${n}`,
      role: Role.Doctor,
      email: `bs${n}@hospital.local`,
      phone: `09010000${n}`,
    });
  }

  for (let i = 1; i <= 10; i += 1) {
    const n = String(i).padStart(2, '0');
    accounts.push({
      username: `bn${n}`,
      fullName: `Benh nhan ${n}`,
      role: Role.Patient,
      email: `bn${n}@hospital.local`,
      phone: `09020000${n}`,
      patient: {
        gender: i % 2 === 0 ? Gender.Female : Gender.Male,
        dob: `19${80 + i}-05-15`,
        idCard: `0792000${String(i).padStart(5, '0')}`,
        phone: `09020000${n}`,
      },
    });
  }

  return accounts;
}

/**
 * Seed tai khoan demo 5 vai tro (admin, le tan, duoc si, bs01-bs20, bn01-bn10).
 * Idempotent: bo qua tai khoan da ton tai. Tai khoan bn duoc lien ket ho so benh nhan.
 */
export async function seed(dataSource: DataSource): Promise<void> {
  const userRepository = dataSource.getRepository(User);
  const patientRepository = dataSource.getRepository(Patient);
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_COST);

  let created = 0;

  for (const account of buildAccounts()) {
    const existing = await userRepository.findOne({ where: { username: account.username } });
    if (existing) {
      continue;
    }

    const user = userRepository.create({
      username: account.username,
      passwordHash,
      fullName: account.fullName,
      email: account.email,
      phone: account.phone,
      role: account.role,
      isActive: true,
    });
    await userRepository.save(user);
    created += 1;

    if (account.patient) {
      const seq = Number(account.username.replace('bn', ''));
      const patient = patientRepository.create({
        patientCode: `BN-${SEED_DATE}-${String(seq).padStart(4, '0')}`,
        userId: user.id,
        fullName: account.fullName,
        dob: account.patient.dob,
        gender: account.patient.gender,
        idCard: account.patient.idCard,
        phone: account.patient.phone,
        address: null,
        bloodType: null,
        allergyNote: null,
        insuranceCode: null,
        insuranceRate: InsuranceRate.Rate80,
        insuranceExpiry: '2030-12-31',
      });
      await patientRepository.save(patient);
    }
  }

  console.log(`[01-users] Da tao ${created} tai khoan demo (mat khau: ${DEMO_PASSWORD}).`);
}
