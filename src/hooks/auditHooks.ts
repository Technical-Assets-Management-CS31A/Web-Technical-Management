import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addToRosterApi,
  auditReportApi,
  completeAuditApi,
  getAuditApi,
  importAuditApi,
  listAuditsApi,
  roomChecklistApi,
  roomRosterApi,
  scanAuditBatchApi,
  signOffAuditApi,
  startAuditApi,
} from "../api/audit_api";
import type { AuditListParams } from "../@types/types";
import { ASSETS_KEY } from "./assetHooks";

export const AUDITS_KEY = ["audits"] as const;
export const ROSTER_KEY = ["room-roster"] as const;

export const useAuditPage = (params: AuditListParams) =>
  queryOptions({
    queryKey: [...AUDITS_KEY, "page", params],
    queryFn: () => listAuditsApi(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

export const useGetAudit = (id: string) =>
  queryOptions({
    queryKey: [...AUDITS_KEY, id],
    queryFn: () => getAuditApi(id),
    enabled: !!id,
    staleTime: 0,
  });

export const useRoomRoster = (roomId: string) =>
  queryOptions({
    queryKey: [...ROSTER_KEY, roomId],
    queryFn: () => roomRosterApi(roomId),
    enabled: !!roomId,
    staleTime: 30 * 1000,
  });

const useInvalidateAudits = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: AUDITS_KEY });
    // The Reports page has an audits report.
    queryClient.invalidateQueries({ queryKey: ["reports"] });
  };
};

export const useStartAudit = () => {
  const onSuccess = useInvalidateAudits();
  return useMutation({ mutationFn: startAuditApi, mutationKey: ["start-audit"], onSuccess });
};

export const useScanAuditBatch = () => {
  const onSuccess = useInvalidateAudits();
  return useMutation({ mutationFn: scanAuditBatchApi, mutationKey: ["audit-scans"], onSuccess });
};

export const useCompleteAudit = () => {
  const onSuccess = useInvalidateAudits();
  return useMutation({ mutationFn: completeAuditApi, mutationKey: ["complete-audit"], onSuccess });
};

export const useSignOffAudit = () => {
  const onSuccess = useInvalidateAudits();
  return useMutation({ mutationFn: signOffAuditApi, mutationKey: ["sign-off-audit"], onSuccess });
};

export const useImportAudit = () => {
  const onSuccess = useInvalidateAudits();
  return useMutation({ mutationFn: importAuditApi, mutationKey: ["import-audit"], onSuccess });
};

export const useAuditReport = () => useMutation({ mutationFn: auditReportApi, mutationKey: ["audit-report"] });

export const useRoomChecklist = () => useMutation({ mutationFn: roomChecklistApi, mutationKey: ["room-checklist"] });

// Moving assets into a room changes their home room, so asset lists refresh too.
export const useAddToRoster = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addToRosterApi,
    mutationKey: ["add-to-roster"],
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ROSTER_KEY });
      queryClient.invalidateQueries({ queryKey: ASSETS_KEY });
    },
  });
};
