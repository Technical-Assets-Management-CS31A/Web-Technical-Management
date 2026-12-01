import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  activeKioskSessionsApi,
  allLoansApi,
  changeLoanRoomApi,
  checkBorrowerApi,
  createManualLoanApi,
  dashboardSummaryApi,
  failKioskSessionApi,
  getKioskSessionApi,
  getLoanApi,
  loanPhotoApi,
  markLoanMissingApi,
  setLoanBorrowerApi,
  staffReturnLoanApi,
  stationHealthApi,
  uploadSessionPhotoApi,
  voidLoanApi,
} from "../api/loan_api";
import type { LoanFilters } from "../@types/types";

export const LOANS_KEY = ["loans"] as const;

export const useAllLoans = (filters: LoanFilters = {}) => {
  return queryOptions({
    queryFn: () => allLoansApi(filters),
    queryKey: [...LOANS_KEY, filters],
    staleTime: 30 * 1000,
  });
};

export const useGetLoan = (id: string) => {
  return queryOptions({
    queryFn: () => getLoanApi(id),
    queryKey: [...LOANS_KEY, id],
    enabled: !!id,
  });
};

const useInvalidateLoans = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: LOANS_KEY });
    queryClient.invalidateQueries({ queryKey: ["assets"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    // Marking missing places a hold, a liability and an instructor freeze (GET /violations).
    queryClient.invalidateQueries({ queryKey: ["violations"] });
  };
};

export const useMarkLoanMissing = () => {
  const onSuccess = useInvalidateLoans();
  return useMutation({ mutationFn: markLoanMissingApi, mutationKey: ["mark-missing"], onSuccess });
};

export const useStaffReturnLoan = () => {
  const onSuccess = useInvalidateLoans();
  return useMutation({ mutationFn: staffReturnLoanApi, mutationKey: ["staff-return"], onSuccess });
};

export const useChangeLoanRoom = () => {
  const onSuccess = useInvalidateLoans();
  return useMutation({ mutationFn: changeLoanRoomApi, mutationKey: ["change-room"], onSuccess });
};

export const useVoidLoan = () => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateLoans();
  return useMutation({
    mutationFn: voidLoanApi,
    mutationKey: ["void-loan"],
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
};

export const useCreateManualLoan = () => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateLoans();
  return useMutation({
    mutationFn: createManualLoanApi,
    mutationKey: ["manual-loan"],
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["standing"] });
    },
  });
};

export const useSetLoanBorrower = () => {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateLoans();
  return useMutation({
    mutationFn: setLoanBorrowerApi,
    mutationKey: ["loan-borrower"],
    onSuccess: () => {
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
  });
};

/** A lookup, not a save: run on demand from the borrower form. */
export const useCheckBorrower = () => useMutation({ mutationFn: checkBorrowerApi, mutationKey: ["check-borrower"] });

/** The checkout photo as a blob (photoUrl needs the token, so it cannot be an <img src>). */
export const useLoanPhoto = (loanId: string, hasPhoto: boolean) =>
  queryOptions({
    queryFn: () => loanPhotoApi(loanId),
    // Own key root: loan refreshes (frequent, from realtime events) must not re-download the photo.
    queryKey: ["loan-photo", loanId],
    enabled: !!loanId && hasPhoto,
    staleTime: Infinity,
    retry: false,
  });

// ── Live board ───────────────────────────────────────────────────────────────

export const useDashboardSummary = () => {
  return queryOptions({
    queryFn: dashboardSummaryApi,
    queryKey: ["dashboard", "summary"],
    staleTime: 30 * 1000,
  });
};

export const useStationHealth = () => {
  return queryOptions({
    queryFn: stationHealthApi,
    queryKey: ["dashboard", "stations"],
    staleTime: 30 * 1000,
  });
};

// ── Kiosk sessions ───────────────────────────────────────────────────────────

export const useActiveKioskSessions = () => {
  return queryOptions({
    queryFn: activeKioskSessionsApi,
    queryKey: ["kioskSessions", "active"],
    staleTime: 0,
    refetchInterval: 2000,
  });
};

export const useKioskSession = (id: string | null) => {
  return queryOptions({
    queryFn: () => getKioskSessionApi(id as string),
    queryKey: ["kioskSessions", "one", id],
    enabled: !!id,
    staleTime: 0,
  });
};

export const useUploadSessionPhoto = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadSessionPhotoApi,
    mutationKey: ["session-photo"],
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["kioskSessions"] }),
  });
};

export const useFailKioskSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: failKioskSessionApi,
    mutationKey: ["session-fail"],
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["kioskSessions"] }),
  });
};
