import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { Icd10 } from './entities/icd10.entity';
import { Service } from './entities/service.entity';
import { Specialty } from './entities/specialty.entity';

/**
 * Module danh muc TV1-07: chuyen khoa, dich vu, ma benh ICD-10.
 * Export CatalogService de cac module khac (dat lich, kham benh) tai su dung.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Specialty, Service, Icd10])],
  controllers: [CatalogController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
