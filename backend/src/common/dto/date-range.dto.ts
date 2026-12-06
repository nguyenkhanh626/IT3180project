import { IsDateString, IsOptional } from 'class-validator';

/**
 * Khoang ngay cho cac API bao cao: ?from=YYYY-MM-DD&to=YYYY-MM-DD.
 * Rang buoc from <= to thuoc nghiep vu cua service (tuy API).
 */
export class DateRangeDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
