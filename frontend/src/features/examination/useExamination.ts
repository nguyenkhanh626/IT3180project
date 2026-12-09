import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchAppointments } from '@/shared/api/appointments.api';
import { searchIcd10 } from '@/shared/api/catalog.api';
import {
  finalizeMedicalRecord,
  getMedicalRecord,
  startExamination,
  updateMedicalRecord,
  type UpdateMedicalRecordPayload,
  upsertPrescription,
  type UpsertPrescriptionPayload,
} from '@/shared/api/examination.api';
import { getMedicines } from '@/shared/api/medicines.api';
import { getPatientHistory } from '@/shared/api/patients.api';

export const examinationKeys = {
  all: ['examination'] as const,
  queue: (date: string) => [...examinationKeys.all, 'queue', date] as const,
  record: (id: string) => [...examinationKeys.all, 'record', id] as const,
  patientHistory: (patientId: string) =>
    [...examinationKeys.all, 'patient-history', patientId] as const,
  icd10: (keyword: string) => [...examinationKeys.all, 'icd10', keyword] as const,
  medicines: (keyword: string) => [...examinationKeys.all, 'medicines', keyword] as const,
};

/**
 * Danh sách bệnh nhân chờ khám / đang khám của bác sĩ trong ngày (TV4-06).
 * Tự động làm mới mỗi 10 giây.
 */
export function useDoctorQueueQuery(date: string) {
  return useQuery({
    queryKey: examinationKeys.queue(date),
    queryFn: () =>
      fetchAppointments({
        date,
        status: 'checked_in,in_progress',
      }),
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
  });
}

export function useStartExaminationMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (appointmentId: string) => startExamination(appointmentId),
    onSuccess: (record) => {
      void queryClient.invalidateQueries({ queryKey: examinationKeys.all });
      queryClient.setQueryData(examinationKeys.record(record.id), record);
    },
  });
}

export function useMedicalRecordQuery(recordId?: string | null) {
  return useQuery({
    queryKey: examinationKeys.record(recordId ?? ''),
    queryFn: () => getMedicalRecord(recordId!),
    enabled: Boolean(recordId),
    retry: false,
  });
}

export function useUpdateMedicalRecordMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateMedicalRecordPayload }) =>
      updateMedicalRecord(id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(examinationKeys.record(updated.id), updated);
    },
  });
}

export function useUpsertPrescriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      medicalRecordId,
      payload,
    }: {
      medicalRecordId: string;
      payload: UpsertPrescriptionPayload;
    }) => upsertPrescription(medicalRecordId, payload),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({
        queryKey: examinationKeys.record(variables.medicalRecordId),
      });
    },
  });
}

export function useFinalizeMedicalRecordMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => finalizeMedicalRecord(id),
    onSuccess: (res) => {
      queryClient.setQueryData(examinationKeys.record(res.medicalRecord.id), res.medicalRecord);
      void queryClient.invalidateQueries({ queryKey: examinationKeys.all });
    },
  });
}

export function usePatientHistoryForDoctorQuery(patientId?: string | null) {
  return useQuery({
    queryKey: examinationKeys.patientHistory(patientId ?? ''),
    queryFn: () => getPatientHistory(patientId!),
    enabled: Boolean(patientId),
  });
}

export function useIcd10SearchQuery(keyword: string) {
  const trimmed = keyword.trim();
  return useQuery({
    queryKey: examinationKeys.icd10(trimmed),
    queryFn: () => searchIcd10(trimmed),
    enabled: trimmed.length >= 1,
    staleTime: 60_000,
  });
}

export function useMedicinesSearchQuery(keyword: string) {
  const trimmed = keyword.trim();
  return useQuery({
    queryKey: examinationKeys.medicines(trimmed),
    queryFn: () => getMedicines({ q: trimmed || undefined, limit: 20, isActive: true }),
    staleTime: 15_000,
  });
}
