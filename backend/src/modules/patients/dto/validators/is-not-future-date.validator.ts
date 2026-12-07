import { registerDecorator, ValidationArguments, ValidationOptions } from 'class-validator';

const VN_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getTodayVietnamDateString(now: Date = new Date()): string {
  return VN_DATE_FORMATTER.format(now);
}

export function isValidCalendarDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() + 1 === month &&
    check.getUTCDate() === day
  );
}

export function IsCalendarDate(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isCalendarDate',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} phải có định dạng YYYY-MM-DD hợp lệ`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown): boolean {
          return isValidCalendarDateString(value);
        },
      },
    });
  };
}

export function IsNotFutureDate(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isNotFutureDate',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} phải là ngày hợp lệ (YYYY-MM-DD) và không được ở tương lai`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, _args: ValidationArguments): boolean {
          void _args;
          if (!isValidCalendarDateString(value)) {
            return false;
          }
          const today = getTodayVietnamDateString();
          return value <= today;
        },
      },
    });
  };
}
