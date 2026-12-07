import { http } from './http';

export interface AppointmentItem {
  id: string;
  patientId: string;
  doctorId: string;
  appointmentDate: string;
  startTime: string | null;
  endTime: string | null;
  source: string;
  status: string;
  reason: string | null;
  queueNumber: number | null;
  cancelReason?: string | null;
  doctor?: {
    id: string;
    licenseNumber?: string;
    user?: {
      fullName?: string;
      username?: string;
    };
    specialty?: {
      id: string;
      name: string;
    };
  };
}

export async function fetchAppointments(date?: string): Promise<AppointmentItem[]> {
  const res = await http.get('/appointments', {
    params: date ? { date } : undefined,
  });
  return res.data?.data ?? res.data ?? [];
}

export async function confirmAppointment(id: string): Promise<AppointmentItem> {
  const res = await http.patch(`/appointments/${id}/confirm`);
  return res.data?.data ?? res.data;
}

export async function cancelAppointment(
  id: string,
  cancelReason?: string,
): Promise<AppointmentItem> {
  const res = await http.patch(`/appointments/${id}/cancel`, {
    cancelReason,
  });
  return res.data?.data ?? res.data;
}

export async function checkInAppointment(id: string): Promise<AppointmentItem> {
  const res = await http.patch(`/appointments/${id}/check-in`);
  return res.data?.data ?? res.data;
}

export async function createWalkInAppointment(payload: {
  patientId: string;
  doctorId: string;
  appointmentDate?: string;
  reason?: string;
}): Promise<AppointmentItem> {
  const res = await http.post('/appointments/walk-in', payload);
  return res.data?.data ?? res.data;
}