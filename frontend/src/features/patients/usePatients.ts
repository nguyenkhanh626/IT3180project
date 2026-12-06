import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createPatient,
  type CreatePatientPayload,
  getPatients,
  linkPatient,
  type LinkPatientPayload,
  type QueryPatientsParams,
  registerPatient,
  type RegisterPatientPayload,
  updatePatient,
  type UpdatePatientPayload,
} from '@/shared/api/patients.api';

export const patientsKeys = {
  all: ['patients'] as const,
  list: (params: QueryPatientsParams) => ['patients', 'list', params] as const,
  detail: (id: string) => ['patients', 'detail', id] as const,
};

export function usePatientsQuery(params: QueryPatientsParams) {
  return useQuery({
    queryKey: patientsKeys.list(params),
    queryFn: () => getPatients(params),
    placeholderData: keepPreviousData,
  });
}

export function useCreatePatientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePatientPayload) => createPatient(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: patientsKeys.all });
    },
  });
}

export function useUpdatePatientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdatePatientPayload }) =>
      updatePatient(id, payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: patientsKeys.all });
      void queryClient.invalidateQueries({
        queryKey: patientsKeys.detail(variables.id),
      });
    },
  });
}

export function useRegisterPatientMutation() {
  return useMutation({
    mutationFn: (payload: RegisterPatientPayload) => registerPatient(payload),
  });
}

export function useLinkPatientMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LinkPatientPayload) => linkPatient(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: patientsKeys.all });
    },
  });
}
