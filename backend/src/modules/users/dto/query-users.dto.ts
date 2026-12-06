import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { Role } from '../../../common/enums';

export class QueryUsersDto extends PaginationDto {
  @ApiPropertyOptional({ enum: Role, description: 'Loc theo vai tro' })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ description: 'Tim theo ten dang nhap, ho ten hoac email' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  keyword?: string;
}
