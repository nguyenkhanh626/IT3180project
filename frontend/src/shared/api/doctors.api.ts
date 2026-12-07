import {http} from './http';

export interface DoctorScheduleItem {
  id?: string;
  doctorId?: string;
  weekday: number;
  startTime: string;
  endTime: string;
  slotMinutes?: number;
  isActive?: boolean;
}

export interface DoctorSummary {
  id: string;
  userId: string;
  specialtyId: string;
  licenseNumber: string;
  bio?: string | null;
  user?: {
    id: string;
    fullName?: string;
    username?: string;
  };
  specialty?: {
    id: string;
    name?: string;
  };
}

export interface AvailableSlot {
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

export async function fetchDoctorSlots(
  doctorId: string,
  date: string,
): Promise<AvailableSlot[]> {
  const res = await http.get(`/doctors/${doctorId}/slots`, {
    params: { date },
  });
  return res.data?.data ?? res.data;
}

export async function fetchDoctors(specialtyId?: string): Promise<DoctorSummary[]> {
  const res = await http.get('/doctors', {
    params: specialtyId ? { specialtyId } : undefined,
  });
  return res.data?.data ?? res.data;
}

export async function fetchDoctorSchedules(doctorId: string): Promise<DoctorScheduleItem[]> {
  const res = await http.get(`/doctors/${doctorId}/schedules`);
  return res.data?.data ?? res.data;
}

export async function updateDoctorSchedules(
  doctorId: string,
  schedules: DoctorScheduleItem[],
): Promise<DoctorScheduleItem[]> {
  const res = await http.put(`/doctors/${doctorId}/schedules`, { schedules });
  return res.data?.data ?? res.data;
}