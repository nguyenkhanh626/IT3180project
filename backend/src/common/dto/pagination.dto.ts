import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/**
 * Tham so phan trang dung chung: ?page=1&limit=20.
 * Mac dinh page = 1, limit = 20, limit toi da 100 de tranh query qua lon.
 */
export class PaginationDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;

  /** So ban ghi can bo qua, dung truc tiep cho TypeORM skip. */
  get skip(): number {
    return (this.page - 1) * this.limit;
  }
}
