import type { TopDiseaseItem } from '@/shared/types/models';

/**
 * Dữ liệu mẫu cho bảng top 10 bệnh (TV1-11): chỉ dùng khi API reports/top-diseases
 * chưa sẵn sàng hoặc gọi thất bại, để dashboard vẫn hiển thị được khi demo.
 */
export const MOCK_TOP_DISEASES: TopDiseaseItem[] = [
  { icd10Code: 'J00', icd10Name: 'Viêm mũi họng cấp', count: 42, percentage: 18.7 },
  { icd10Code: 'J06', icd10Name: 'Nhiễm trùng đường hô hấp trên cấp', count: 35, percentage: 15.6 },
  { icd10Code: 'K29', icd10Name: 'Viêm dạ dày - tá tràng', count: 28, percentage: 12.4 },
  { icd10Code: 'I10', icd10Name: 'Tăng huyết áp nguyên phát', count: 24, percentage: 10.7 },
  { icd10Code: 'E11', icd10Name: 'Đái tháo đường type 2', count: 19, percentage: 8.4 },
  { icd10Code: 'M54', icd10Name: 'Đau lưng', count: 15, percentage: 6.7 },
  { icd10Code: 'J18', icd10Name: 'Viêm phổi, tác nhân không xác định', count: 12, percentage: 5.3 },
  { icd10Code: 'N39', icd10Name: 'Nhiễm trùng đường tiết niệu', count: 9, percentage: 4.0 },
  { icd10Code: 'K21', icd10Name: 'Trào ngược dạ dày - thực quản', count: 7, percentage: 3.1 },
  { icd10Code: 'L20', icd10Name: 'Viêm da dị ứng', count: 5, percentage: 2.2 },
];

export const MOCK_TOP_DISEASES_TOTAL_CASES = MOCK_TOP_DISEASES.reduce(
  (sum, item) => sum + item.count,
  0,
);
