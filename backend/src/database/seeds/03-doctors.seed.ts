import { DataSource } from 'typeorm';
import { Specialty } from '../../modules/catalog/entities/specialty.entity';
import { DoctorSchedule } from '../../modules/doctors/entities/doctor-schedule.entity';
import { Doctor } from '../../modules/doctors/entities/doctor.entity';
import { User } from '../../modules/users/entities/user.entity';

const DEFAULT_SHIFTS = [
  { startTime: '07:30:00', endTime: '11:30:00', slotMinutes: 30 },
  { startTime: '13:30:00', endTime: '16:30:00', slotMinutes: 30 },
];

export async function seed(dataSource: DataSource): Promise<void> {
  const userRepo = dataSource.getRepository(User);
  const specialtyRepo = dataSource.getRepository(Specialty);
  const doctorRepo = dataSource.getRepository(Doctor);
  const scheduleRepo = dataSource.getRepository(DoctorSchedule);

  const specialties = await specialtyRepo.find({ order: { id: 'ASC' } });
  if (specialties.length === 0) {
    return;
  }

  const doctors: Doctor[] = [];

  for (let i = 1; i <= 20; i++) {
    const suffix = String(i).padStart(2, '0');
    const username = `bs${suffix}`;
    const user = await userRepo.findOne({ where: { username } });
    if (!user) {
      continue;
    }

    let doctor = await doctorRepo.findOne({ where: { userId: user.id } });
    if (!doctor) {
      const specialty = specialties[(i - 1) % specialties.length];
      doctor = doctorRepo.create({
        userId: user.id,
        specialtyId: specialty.id,
        licenseNumber: `CCHN-${suffix}`,
        bio: `Bác sĩ chuyên khoa ${specialty.name} (${user.fullName ?? username}).`,
      });
      doctor = await doctorRepo.save(doctor);
    }

    doctors.push(doctor);
  }

  for (const doctor of doctors) {
    const existingSchedules = await scheduleRepo.count({
      where: { doctorId: doctor.id },
    });
    if (existingSchedules > 0) {
      continue;
    }

    const scheduleEntities: DoctorSchedule[] = [];
    for (let weekday = 1; weekday <= 5; weekday++) {
      for (const shift of DEFAULT_SHIFTS) {
        scheduleEntities.push(
          scheduleRepo.create({
            doctorId: doctor.id,
            weekday,
            startTime: shift.startTime,
            endTime: shift.endTime,
            slotMinutes: shift.slotMinutes,
            isActive: true,
          }),
        );
      }
    }

    await scheduleRepo.save(scheduleEntities);
  }
}
