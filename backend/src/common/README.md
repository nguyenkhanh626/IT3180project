# common/ - Ha tang dung chung (TV1-03)

Thu muc nay chua thanh phan dung chung cho toan backend. Code nghiep vu chi duoc import
qua day, khong lap lai logic.

## 1. Xac thuc & phan quyen

- `@Public()` (`decorators/public.decorator.ts`): danh dau route khong can JWT. Moi route
  khac deu bi `JwtAuthGuard` toan cuc chan neu thieu access token.
- `@Roles(Role.Admin, ...)` (`decorators/roles.decorator.ts`): chi dinh vai tro duoc phep.
  `RolesGuard` tra 403 khi sai vai tro.
- `@CurrentUser()` (`decorators/current-user.decorator.ts`): lay `AuthUser { id, role, patientId? }`
  tu access token.

```ts
@Public()
@Post('login')
login() {}

@Roles(Role.Admin)
@Get()
findAll() {}

@Get('me')
me(@CurrentUser() user: AuthUser) {}
```

## 2. Loi nghiep vu

Moi loi nghiep vu nem `AppError(code, message, httpStatus)`. Ma loi khai bao trong
`errors/error-codes.ts`. `AllExceptionsFilter` chuan hoa response thanh `{ code, message }`.

```ts
import { AppError } from '../../common/errors/app-error';
import { ErrorCodes } from '../../common/errors/error-codes';

throw AppError.conflict(ErrorCodes.SLOT_TAKEN, 'Slot da co nguoi dat.');
```

Quy uoc HTTP: 400 du lieu sai, 401 chua dang nhap, 403 sai quyen, 404 khong tim thay,
409 vi pham trang thai hoac trung.

## 3. OwnershipService

Kiem tra quyen so huu du lieu ca nhan (BR-16). Voi endpoint tra du lieu cua mot benh nhan:

```ts
constructor(private readonly ownership: OwnershipService) {}

findOne(@Param('id') patientId: string, @CurrentUser() user: AuthUser) {
  this.ownership.assertPatientAccess(user, patientId);
  // ...
}
```

Patient truy cap ho so khac (hoac chua lien ket ho so) nhan 403.

## 4. CounterService - sinh so tu dong

Sinh so tang dan theo ngay dua tren bang `daily_counters` bang
`INSERT ... ON CONFLICT DO UPDATE ... RETURNING`, an toan khi goi song song.

```ts
// So thu tu kham theo bac si: queue:<doctor_id>
const queueNumber = await this.counter.next(`queue:${doctorId}`, date, manager);

// Ma benh nhan: BN-YYYYMMDD-XXXX
const seq = await this.counter.next('patient_code', date, manager);
const patientCode = `BN-${date.replace(/-/g, '')}-${seq.toString().padStart(4, '0')}`;

// Ma hoa don: HD-YYYYMMDD-XXXX
const invoiceSeq = await this.counter.next('invoice_code', date, manager);
```

- `date` mac dinh la hom nay theo `Asia/Ho_Chi_Minh` (dinh dang `YYYY-MM-DD`).
- Truyen `manager` khi goi trong `dataSource.transaction(...)` de cung transaction.

## 5. DTO phan trang / khoang ngay

```ts
export class QueryPatientsDto extends PaginationDto {
  @IsOptional()
  @IsString()
  q?: string;
}

@Get()
findAll(@Query() query: QueryPatientsDto) {
  return this.service.findMany(query.q, query.skip, query.limit);
}
```

`DateRangeDto` dung cho cac API bao cao: `?from=YYYY-MM-DD&to=YYYY-MM-DD`.

## 6. Dang ky

`CommonModule` da duoc import trong `AppModule`. No danh dau 2 guard toan cuc qua
`APP_GUARD` (JwtAuthGuard truoc RolesGuard) va export `CounterService`, `OwnershipService`,
`JwtModule` cho cac module khac inject truc tiep.

## 7. Audit (P1 - TV1-10)

`@Audit(action, entity)` va `AuditInterceptor` moi la khung. TV1-10 se bo sung ghi bang
`audit_logs` (user_id, action, entity, entity_id, before/after, ip).
