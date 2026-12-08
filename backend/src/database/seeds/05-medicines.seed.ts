import { DataSource } from 'typeorm';
import { InventoryReferenceType, InventoryTransactionType } from '../../common/enums';
import { InventoryTransaction } from '../../modules/inventory/entities/inventory-transaction.entity';
import { MedicineBatch } from '../../modules/medicines/entities/medicine-batch.entity';
import { Medicine } from '../../modules/medicines/entities/medicine.entity';

interface SeedBatchSpec {
  batchNo: string;
  offsetDays: number;
  importPrice: number;
  quantityInitial: number;
  quantityRemaining: number;
}

interface SeedMedicineSpec {
  code: string;
  name: string;
  activeIngredient: string;
  unit: string;
  price: number;
  minStock: number;
  insuranceCovered: boolean;
  manufacturer: string;
  category: string;
  batches: SeedBatchSpec[];
}

function addDaysVietnamDate(offsetDays: number): string {
  const now = new Date();
  const vnTodayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(now);
  const [y, m, d] = vnTodayStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return utcDate.toISOString().slice(0, 10);
}

const DEMO_MEDICINES: SeedMedicineSpec[] = [
  {
    code: 'PARA500',
    name: 'Paracetamol 500mg',
    activeIngredient: 'Paracetamol',
    unit: 'viên',
    price: 1500,
    minStock: 50,
    insuranceCovered: true,
    manufacturer: 'DHG Pharma',
    category: 'Giảm đau - Hạ sốt',
    batches: [
      // Lo het han nhung con ton de kiem tra loc dung (khong tinh vao ton kha dung)
      {
        batchNo: 'PARA-EXP-01',
        offsetDays: -20,
        importPrice: 900,
        quantityInitial: 50,
        quantityRemaining: 40,
      },
      // Hai lo con han de demo buoc 6 tach 1 dong thuoc qua 2 lo FEFO
      {
        batchNo: 'PARA-LOT-01',
        offsetDays: 120,
        importPrice: 1000,
        quantityInitial: 30,
        quantityRemaining: 8,
      },
      {
        batchNo: 'PARA-LOT-02',
        offsetDays: 360,
        importPrice: 1100,
        quantityInitial: 80,
        quantityRemaining: 50,
      },
    ],
  },
  {
    code: 'AMOX500',
    name: 'Amoxicillin 500mg',
    activeIngredient: 'Amoxicillin',
    unit: 'viên',
    price: 3000,
    minStock: 40,
    insuranceCovered: true,
    manufacturer: 'Imexpharm',
    category: 'Kháng sinh',
    batches: [
      {
        batchNo: 'AMOX-LOT-01',
        offsetDays: 150,
        importPrice: 2000,
        quantityInitial: 40,
        quantityRemaining: 10,
      },
      {
        batchNo: 'AMOX-LOT-02',
        offsetDays: 420,
        importPrice: 2100,
        quantityInitial: 100,
        quantityRemaining: 60,
      },
    ],
  },
  {
    code: 'OMEP20',
    name: 'Omeprazole 20mg',
    activeIngredient: 'Omeprazole',
    unit: 'viên',
    price: 4500,
    minStock: 30,
    insuranceCovered: true,
    manufacturer: 'Stada Việt Nam',
    category: 'Tiêu hóa',
    batches: [
      {
        batchNo: 'OMEP-LOT-01',
        offsetDays: 110,
        importPrice: 3000,
        quantityInitial: 20,
        quantityRemaining: 6,
      },
      {
        batchNo: 'OMEP-LOT-02',
        offsetDays: 330,
        importPrice: 3100,
        quantityInitial: 60,
        quantityRemaining: 45,
      },
    ],
  },
];

const BASE_CATALOG: Array<Omit<SeedMedicineSpec, 'code' | 'batches'>> = [
  {
    name: 'Ibuprofen 400mg',
    activeIngredient: 'Ibuprofen',
    unit: 'viên',
    price: 2500,
    minStock: 60,
    insuranceCovered: true,
    manufacturer: 'DHG Pharma',
    category: 'Giảm đau - Hạ sốt',
  },
  {
    name: 'Cefuroxime 500mg',
    activeIngredient: 'Cefuroxime',
    unit: 'viên',
    price: 8500,
    minStock: 40,
    insuranceCovered: true,
    manufacturer: 'Mekophar',
    category: 'Kháng sinh',
  },
  {
    name: 'Azithromycin 500mg',
    activeIngredient: 'Azithromycin',
    unit: 'viên',
    price: 12000,
    minStock: 30,
    insuranceCovered: true,
    manufacturer: 'Pymepharco',
    category: 'Kháng sinh',
  },
  {
    name: 'Loratadine 10mg',
    activeIngredient: 'Loratadine',
    unit: 'viên',
    price: 2000,
    minStock: 50,
    insuranceCovered: true,
    manufacturer: 'Traphaco',
    category: 'Dị ứng',
  },
  {
    name: 'Cetirizine 10mg',
    activeIngredient: 'Cetirizine',
    unit: 'viên',
    price: 2200,
    minStock: 50,
    insuranceCovered: true,
    manufacturer: 'OPV',
    category: 'Dị ứng',
  },
  {
    name: 'Amlodipine 5mg',
    activeIngredient: 'Amlodipine',
    unit: 'viên',
    price: 3500,
    minStock: 80,
    insuranceCovered: true,
    manufacturer: 'Stada Việt Nam',
    category: 'Tim mạch',
  },
  {
    name: 'Losartan 50mg',
    activeIngredient: 'Losartan potassium',
    unit: 'viên',
    price: 5000,
    minStock: 60,
    insuranceCovered: true,
    manufacturer: 'Boston Pharma',
    category: 'Tim mạch',
  },
  {
    name: 'Metformin 850mg',
    activeIngredient: 'Metformin HCl',
    unit: 'viên',
    price: 3200,
    minStock: 100,
    insuranceCovered: true,
    manufacturer: 'Domesco',
    category: 'Nội tiết',
  },
  {
    name: 'Salbutamol 2mg',
    activeIngredient: 'Salbutamol',
    unit: 'viên',
    price: 1800,
    minStock: 40,
    insuranceCovered: true,
    manufacturer: 'Pharmedic',
    category: 'Hô hấp',
  },
  {
    name: 'Acetylcysteine 200mg',
    activeIngredient: 'Acetylcysteine',
    unit: 'gói',
    price: 3500,
    minStock: 60,
    insuranceCovered: true,
    manufacturer: 'DHG Pharma',
    category: 'Hô hấp',
  },
  {
    name: 'Vitamin C 500mg',
    activeIngredient: 'Acid ascorbic',
    unit: 'viên',
    price: 1500,
    minStock: 80,
    insuranceCovered: false,
    manufacturer: 'Traphaco',
    category: 'Vitamin & Khoáng chất',
  },
  {
    name: 'Vitamin B1-B6-B12',
    activeIngredient: 'Thiamin, Pyridoxin, Cyanocobalamin',
    unit: 'viên',
    price: 2500,
    minStock: 50,
    insuranceCovered: false,
    manufacturer: 'Mekophar',
    category: 'Vitamin & Khoáng chất',
  },
  {
    name: 'Natri Clorid 0.9% 500ml',
    activeIngredient: 'Natri clorid',
    unit: 'lọ',
    price: 15000,
    minStock: 30,
    insuranceCovered: true,
    manufacturer: 'B.Braun',
    category: 'Dung dịch truyền',
  },
  {
    name: 'Nước nhỏ mắt Natri Clorid 0.9% 10ml',
    activeIngredient: 'Natri clorid',
    unit: 'lọ',
    price: 6000,
    minStock: 40,
    insuranceCovered: false,
    manufacturer: 'Pharmedic',
    category: 'Mắt - Tai mũi họng',
  },
  {
    name: 'Hydrocortisone 1% 15g',
    activeIngredient: 'Hydrocortisone acetate',
    unit: 'tuýp',
    price: 18000,
    minStock: 20,
    insuranceCovered: true,
    manufacturer: 'Pymepharco',
    category: 'Da liễu',
  },
  {
    name: 'Oresol 27.9g',
    activeIngredient: 'Glucose, Natri clorid, Kali clorid',
    unit: 'gói',
    price: 2500,
    minStock: 70,
    insuranceCovered: true,
    manufacturer: 'DHG Pharma',
    category: 'Tiêu hóa',
  },
  {
    name: 'Domperidone 10mg',
    activeIngredient: 'Domperidone',
    unit: 'viên',
    price: 2200,
    minStock: 50,
    insuranceCovered: true,
    manufacturer: 'Stada Việt Nam',
    category: 'Tiêu hóa',
  },
  {
    name: 'Ceftriaxone 1g',
    activeIngredient: 'Ceftriaxone sodium',
    unit: 'ống',
    price: 35000,
    minStock: 25,
    insuranceCovered: true,
    manufacturer: 'Imexpharm',
    category: 'Kháng sinh',
  },
  {
    name: 'Diclofenac 75mg/3ml',
    activeIngredient: 'Diclofenac sodium',
    unit: 'ống',
    price: 9000,
    minStock: 30,
    insuranceCovered: true,
    manufacturer: 'Domesco',
    category: 'Giảm đau - Hạ sốt',
  },
  {
    name: 'Atorvastatin 20mg',
    activeIngredient: 'Atorvastatin',
    unit: 'viên',
    price: 6500,
    minStock: 50,
    insuranceCovered: true,
    manufacturer: 'Boston Pharma',
    category: 'Tim mạch',
  },
];

function buildAllSeedMedicines(): SeedMedicineSpec[] {
  const list: SeedMedicineSpec[] = [...DEMO_MEDICINES];

  for (let i = 4; i <= 300; i += 1) {
    const template = BASE_CATALOG[(i - 4) % BASE_CATALOG.length];
    const variantGroup = Math.floor((i - 4) / BASE_CATALOG.length) + 1;
    const code = `MED${String(i).padStart(4, '0')}`;
    const name = `${template.name} (#${variantGroup})`;
    const baseImportPrice = Math.max(500, Math.round(template.price * 0.65));

    const batches: SeedBatchSpec[] = [];

    if (i <= 10) {
      // Can date (< 90 ngay) de test va demo canh bao
      batches.push({
        batchNo: `${code}-NEAR`,
        offsetDays: 20 + (i - 4) * 9,
        importPrice: baseImportPrice,
        quantityInitial: 50,
        quantityRemaining: 25 + i,
      });
      batches.push({
        batchNo: `${code}-MAIN`,
        offsetDays: 300,
        importPrice: baseImportPrice,
        quantityInitial: 100,
        quantityRemaining: 80,
      });
    } else if (i <= 16) {
      // Lo da het han nhung van con ton kho
      batches.push({
        batchNo: `${code}-EXP`,
        offsetDays: -(i - 8) * 3,
        importPrice: baseImportPrice,
        quantityInitial: 30,
        quantityRemaining: 12,
      });
      batches.push({
        batchNo: `${code}-OK`,
        offsetDays: 240,
        importPrice: baseImportPrice,
        quantityInitial: 90,
        quantityRemaining: 70,
      });
    } else if (i <= 22) {
      // Thuoc duoi muc ton toi thieu (minStock cao hon tong ton con han)
      batches.push({
        batchNo: `${code}-LOW`,
        offsetDays: 180,
        importPrice: baseImportPrice,
        quantityInitial: 40,
        quantityRemaining: 10,
      });
    } else {
      // 1-3 lo binh thuong con han
      const batchCount = (i % 3) + 1;
      for (let b = 1; b <= batchCount; b += 1) {
        const qtyInit = 60 + b * 20;
        const qtyRem = 40 + b * 15;
        batches.push({
          batchNo: `${code}-L${b}`,
          offsetDays: 120 + b * 120 + (i % 45),
          importPrice: baseImportPrice,
          quantityInitial: qtyInit,
          quantityRemaining: qtyRem,
        });
      }
    }

    list.push({
      code,
      name,
      activeIngredient: template.activeIngredient,
      unit: template.unit,
      price: template.price,
      minStock: i <= 22 && i > 16 ? 120 : template.minStock,
      insuranceCovered: template.insuranceCovered,
      manufacturer: template.manufacturer,
      category: template.category,
      batches,
    });
  }

  return list;
}

/**
 * Seed 300 thuoc + 1-3 lo moi thuoc (TV5-01):
 * - 3 thuoc demo co 2 lo con han (PARA500, AMOX500, OMEP20).
 * - Co lo can date (< 90 ngay), lo het han con hang, va thuoc duoi min_stock.
 */
export async function seed(dataSource: DataSource): Promise<void> {
  const medicineRepo = dataSource.getRepository(Medicine);
  const batchRepo = dataSource.getRepository(MedicineBatch);
  const txRepo = dataSource.getRepository(InventoryTransaction);

  const specs = buildAllSeedMedicines();

  for (const spec of specs) {
    let medicine = await medicineRepo.findOne({ where: { code: spec.code } });
    if (!medicine) {
      medicine = await medicineRepo.save(
        medicineRepo.create({
          code: spec.code,
          name: spec.name,
          activeIngredient: spec.activeIngredient,
          unit: spec.unit,
          price: spec.price,
          minStock: spec.minStock,
          insuranceCovered: spec.insuranceCovered,
          manufacturer: spec.manufacturer,
          category: spec.category,
          isActive: true,
        }),
      );
    }

    for (const batchSpec of spec.batches) {
      const existingBatch = await batchRepo.findOne({
        where: { medicineId: medicine.id, batchNo: batchSpec.batchNo },
      });
      if (!existingBatch) {
        const savedBatch = await batchRepo.save(
          batchRepo.create({
            medicineId: medicine.id,
            batchNo: batchSpec.batchNo,
            expiryDate: addDaysVietnamDate(batchSpec.offsetDays),
            importPrice: batchSpec.importPrice,
            quantityInitial: batchSpec.quantityInitial,
            quantityRemaining: batchSpec.quantityRemaining,
          }),
        );

        await txRepo.save(
          txRepo.create({
            batchId: savedBatch.id,
            type: InventoryTransactionType.Import,
            quantity: batchSpec.quantityInitial,
            referenceType: InventoryReferenceType.Manual,
            referenceId: null,
            createdBy: null,
          }),
        );
      }
    }
  }
}
