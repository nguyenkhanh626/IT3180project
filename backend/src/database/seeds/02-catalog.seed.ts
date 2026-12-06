import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { ServiceType } from '../../common/enums';
import { Icd10 } from '../../modules/catalog/entities/icd10.entity';
import { Service } from '../../modules/catalog/entities/service.entity';
import { Specialty } from '../../modules/catalog/entities/specialty.entity';

interface ServiceSeed {
  code: string;
  name: string;
  type: ServiceType;
  price: number;
  insuranceCovered: boolean;
}

interface SpecialtySeed {
  name: string;
  description: string;
  services: ServiceSeed[];
}

/** Helper tao nhanh mot dong dich vu cho de doc. */
function svc(
  code: string,
  name: string,
  type: ServiceType,
  price: number,
  insuranceCovered = true,
): ServiceSeed {
  return { code, name, type, price, insuranceCovered };
}

/**
 * 8 chuyen khoa mau (muc TV1-05).
 * Moi chuyen khoa co dung 1 dich vu consultation (gia kham) + 5 dich vu
 * xet nghiem / chan doan hinh anh. Ma dich vu dat theo tien to rieng tung khoa.
 */
const SPECIALTIES: SpecialtySeed[] = [
  {
    name: 'Nội tổng quát',
    description: 'Khám và điều trị các bệnh nội khoa tổng quát.',
    services: [
      svc('NOI-KHAM', 'Khám nội tổng quát', ServiceType.Consultation, 150000),
      svc('NOI-XN1', 'Xét nghiệm công thức máu', ServiceType.Lab, 80000),
      svc('NOI-XN2', 'Xét nghiệm đường huyết', ServiceType.Lab, 60000),
      svc('NOI-XN3', 'Xét nghiệm chức năng gan', ServiceType.Lab, 120000),
      svc('NOI-CD1', 'X-quang ngực', ServiceType.Imaging, 150000),
      svc('NOI-CD2', 'Siêu âm ổ bụng', ServiceType.Imaging, 200000),
    ],
  },
  {
    name: 'Ngoại tổng quát',
    description: 'Khám và điều trị các bệnh ngoại khoa tổng quát.',
    services: [
      svc('NGO-KHAM', 'Khám ngoại tổng quát', ServiceType.Consultation, 180000),
      svc('NGO-XN1', 'Xét nghiệm đông máu', ServiceType.Lab, 100000),
      svc('NGO-XN2', 'Xét nghiệm nhóm máu', ServiceType.Lab, 70000, false),
      svc('NGO-XN3', 'Xét nghiệm nước tiểu', ServiceType.Lab, 50000),
      svc('NGO-CD1', 'X-quang bụng', ServiceType.Imaging, 160000),
      svc('NGO-CD2', 'Siêu âm mô mềm', ServiceType.Imaging, 200000, false),
    ],
  },
  {
    name: 'Sản phụ khoa',
    description: 'Khám thai, khám phụ khoa và theo dõi thai kỳ.',
    services: [
      svc('SAN-KHAM', 'Khám sản phụ khoa', ServiceType.Consultation, 200000),
      svc('SAN-XN1', 'Xét nghiệm beta hCG', ServiceType.Lab, 90000, false),
      svc('SAN-XN2', 'Xét nghiệm PAP smear', ServiceType.Lab, 250000, false),
      svc('SAN-XN3', 'Xét nghiệm vi sinh âm đạo', ServiceType.Lab, 110000),
      svc('SAN-CD1', 'Siêu âm đầu dò', ServiceType.Imaging, 250000),
      svc('SAN-CD2', 'Siêu âm thai', ServiceType.Imaging, 200000),
    ],
  },
  {
    name: 'Nhi khoa',
    description: 'Khám và điều trị bệnh cho trẻ em.',
    services: [
      svc('NHI-KHAM', 'Khám nhi khoa', ServiceType.Consultation, 150000),
      svc('NHI-XN1', 'Xét nghiệm công thức máu', ServiceType.Lab, 70000),
      svc('NHI-XN2', 'Xét nghiệm CRP', ServiceType.Lab, 90000),
      svc('NHI-XN3', 'Xét nghiệm phân', ServiceType.Lab, 50000),
      svc('NHI-CD1', 'X-quang ngực', ServiceType.Imaging, 140000),
      svc('NHI-CD2', 'Siêu âm bụng nhi', ServiceType.Imaging, 180000),
    ],
  },
  {
    name: 'Tai - Mũi - Họng',
    description: 'Khám và điều trị các bệnh tai mũi họng.',
    services: [
      svc('TMH-KHAM', 'Khám tai mũi họng', ServiceType.Consultation, 160000),
      svc('TMH-XN1', 'Nội soi tai', ServiceType.Lab, 150000, false),
      svc('TMH-XN2', 'Nội soi mũi', ServiceType.Lab, 180000, false),
      svc('TMH-XN3', 'Xét nghiệm dịch mũi', ServiceType.Lab, 90000),
      svc('TMH-CD1', 'X-quang xoang', ServiceType.Imaging, 160000),
      svc('TMH-CD2', 'Đo thính lực', ServiceType.Imaging, 200000, false),
    ],
  },
  {
    name: 'Răng - Hàm - Mặt',
    description: 'Khám và điều trị các bệnh răng hàm mặt.',
    services: [
      svc('RHM-KHAM', 'Khám răng hàm mặt', ServiceType.Consultation, 120000),
      svc('RHM-XN1', 'Xét nghiệm máu', ServiceType.Lab, 70000),
      svc('RHM-CD1', 'Chụp X-quang răng', ServiceType.Imaging, 100000, false),
      svc('RHM-CD2', 'Chụp panorama', ServiceType.Imaging, 250000, false),
      svc('RHM-CD3', 'Chụp CT hàm', ServiceType.Imaging, 600000, false),
      svc('RHM-CD4', 'Siêu âm tuyến nước bọt', ServiceType.Imaging, 180000),
    ],
  },
  {
    name: 'Mắt',
    description: 'Khám và điều trị các bệnh về mắt.',
    services: [
      svc('MAT-KHAM', 'Khám mắt', ServiceType.Consultation, 140000),
      svc('MAT-XN1', 'Đo thị lực', ServiceType.Lab, 80000, false),
      svc('MAT-XN2', 'Đo nhãn áp', ServiceType.Lab, 100000, false),
      svc('MAT-XN3', 'Xét nghiệm nước mắt', ServiceType.Lab, 90000),
      svc('MAT-CD1', 'Siêu âm mắt', ServiceType.Imaging, 200000, false),
      svc('MAT-CD2', 'Chụp OCT', ServiceType.Imaging, 500000, false),
    ],
  },
  {
    name: 'Da liễu',
    description: 'Khám và điều trị các bệnh về da.',
    services: [
      svc('DLI-KHAM', 'Khám da liễu', ServiceType.Consultation, 150000),
      svc('DLI-XN1', 'Xét nghiệm nấm', ServiceType.Lab, 100000),
      svc('DLI-XN2', 'Soi da', ServiceType.Lab, 120000, false),
      svc('DLI-XN3', 'Xét nghiệm máu', ServiceType.Lab, 70000),
      svc('DLI-CD1', 'Sinh thiết da', ServiceType.Imaging, 300000, false),
      svc('DLI-CD2', 'Test dị ứng', ServiceType.Imaging, 400000, false),
    ],
  },
];

/** Doc CSV icd10: bo qua dong trong va dong bat dau bang '#'. */
function parseIcd10Csv(content: string): { code: string; nameVi: string }[] {
  const rows: { code: string; nameVi: string }[] = [];

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const commaIndex = line.indexOf(',');
    if (commaIndex === -1) {
      continue;
    }
    const code = line.slice(0, commaIndex).trim();
    const nameVi = line.slice(commaIndex + 1).trim();
    if (code && nameVi) {
      rows.push({ code, nameVi });
    }
  }

  return rows;
}

/**
 * Seed danh muc TV1-05: 8 chuyen khoa, dich vu (1 kham + 5 CLS moi khoa)
 * va ma benh ICD-10 doc tu data/icd10.csv. Idempotent theo ten/khoa chinh.
 */
export async function seed(dataSource: DataSource): Promise<void> {
  const specialtyRepository = dataSource.getRepository(Specialty);
  const serviceRepository = dataSource.getRepository(Service);
  const icd10Repository = dataSource.getRepository(Icd10);

  const existingSpecialties = await specialtyRepository.find();
  const specialtyIdByName = new Map(existingSpecialties.map((item) => [item.name, item.id]));
  let specialtyCreated = 0;

  for (const item of SPECIALTIES) {
    if (specialtyIdByName.has(item.name)) {
      continue;
    }
    const specialty = await specialtyRepository.save(
      specialtyRepository.create({
        name: item.name,
        description: item.description,
        isActive: true,
      }),
    );
    specialtyIdByName.set(item.name, specialty.id);
    specialtyCreated += 1;
  }

  const existingServiceCodes = new Set(
    (await serviceRepository.find({ select: ['code'] })).map((item) => item.code),
  );
  const servicesToCreate: Service[] = [];

  for (const item of SPECIALTIES) {
    const specialtyId = specialtyIdByName.get(item.name);
    if (!specialtyId) {
      continue;
    }
    for (const service of item.services) {
      if (existingServiceCodes.has(service.code)) {
        continue;
      }
      servicesToCreate.push(
        serviceRepository.create({
          code: service.code,
          name: service.name,
          type: service.type,
          specialtyId,
          price: service.price,
          insuranceCovered: service.insuranceCovered,
          isActive: true,
        }),
      );
    }
  }

  if (servicesToCreate.length > 0) {
    await serviceRepository.save(servicesToCreate);
  }

  const existingIcdCodes = new Set(
    (await icd10Repository.find({ select: ['code'] })).map((item) => item.code),
  );
  const csvPath = join(__dirname, 'data', 'icd10.csv');
  const icdRows = parseIcd10Csv(readFileSync(csvPath, 'utf8'));
  const icdToCreate = icdRows
    .filter((row) => !existingIcdCodes.has(row.code))
    .map((row) => icd10Repository.create(row));

  if (icdToCreate.length > 0) {
    await icd10Repository.save(icdToCreate);
  }

  console.log(
    `[02-catalog] Da tao ${specialtyCreated} chuyen khoa, ${servicesToCreate.length} dich vu, ${icdToCreate.length} ma ICD-10.`,
  );
}
