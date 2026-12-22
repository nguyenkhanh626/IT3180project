import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { PrescriptionStatus, Role } from '../../common/enums';
import { AuthUser } from '../../common/types/auth-user.interface';
import { QueryPrescriptionsDto } from './dto/query-prescriptions.dto';
import { PrescriptionsController } from './prescriptions.controller';
import { PrescriptionsService } from './prescriptions.service';

describe('PrescriptionsController (TV4-05)', () => {
  const reflector = new Reflector();

  const pharmacistUser: AuthUser = {
    id: '77777777-7777-4777-8777-777777777777',
    username: 'duoc1',
    role: Role.Pharmacist,
  };

  let service: jest.Mocked<Pick<PrescriptionsService, 'findAll' | 'findOne'>>;
  let controller: PrescriptionsController;

  beforeEach(() => {
    service = {
      findAll: jest.fn(),
      findOne: jest.fn(),
    };
    controller = new PrescriptionsController(service as unknown as PrescriptionsService);
  });

  it('ủy quyền findAll và findOne sang PrescriptionsService đúng tham số', async () => {
    const query: QueryPrescriptionsDto = {
      status: PrescriptionStatus.Issued,
      page: 1,
      limit: 20,
    };
    const prescriptionId = '88888888-8888-4888-8888-888888888888';

    await controller.findAll(query);
    expect(service.findAll).toHaveBeenCalledWith(query);

    await controller.findOne(prescriptionId, pharmacistUser);
    expect(service.findOne).toHaveBeenCalledWith(prescriptionId, pharmacistUser);
  });

  it('cấu hình đúng phân quyền @Roles cho danh sách chờ phát và xem chi tiết đơn thuốc', () => {
    const proto = PrescriptionsController.prototype;

    expect(reflector.get<Role[]>(ROLES_KEY, proto.findAll)).toEqual([Role.Pharmacist]);
    expect(reflector.get<Role[]>(ROLES_KEY, proto.findOne)).toEqual([
      Role.Pharmacist,
      Role.Doctor,
      Role.Patient,
      Role.Admin,
    ]);
  });
});
