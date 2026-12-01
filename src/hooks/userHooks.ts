import {
  keepPreviousData,
  queryOptions,
  useQueryClient,
  useMutation,
} from "@tanstack/react-query";
import { changePasswordApi, meApi } from "../api/auth_api";
import {
  addAuthCardApi,
  allSectionsApi,
  allStudentsApi,
  allUsersApi,
  cancelCardEnrollmentApi,
  cancelEnrollmentSessionApi,
  clearMarkApi,
  clearWarningApi,
  createSectionApi,
  createStudentApi,
  createUserApi,
  deleteStudentApi,
  deleteUserApi,
  getCardEnrollmentApi,
  getEnrollmentSessionApi,
  getStudentFingerprintsApi,
  getStudentApi,
  getStudentStandingApi,
  getViolationsApi,
  getUserApi,
  importStudentsApi,
  listStudentsApi,
  liftFreezeApi,
  liftHoldApi,
  resetTermWarningsApi,
  restoreStudentApi,
  restoreUserApi,
  settleLiabilityApi,
  startCardEnrollmentApi,
  startEnrollmentApi,
  updateAuthCardApi,
  updateStudentApi,
  updateUserApi,
  deleteFingerprintApi,
  replaceAuthCardApi,
  resetUserPasswordApi,
  revokeAuthCardApi,
  setUserActiveApi,
  updateSectionApi,
} from "../api/user_api";
import type { StudentListParams } from "../@types/types";

export const USERS_KEY = ["users"] as const;
export const STUDENTS_KEY = ["students"] as const;
export const SECTIONS_KEY = ["sections"] as const;
export const VIOLATIONS_KEY = ["violations"] as const;

// ── Signed-in account ────────────────────────────────────────────────────────

export const useLoggedInUser = () => {
  return queryOptions({
    queryFn: meApi,
    queryKey: ["me"],
    staleTime: 5 * 60 * 1000
  });
};

export const useChangePassword = () => {
  return useMutation({
    mutationFn: changePasswordApi,
    mutationKey: ["change-password"],
  });
};

// ── Staff and instructor accounts ────────────────────────────────────────────

export const useAllUsers = (includeDeleted = false) => {
  return queryOptions({
    queryFn: () => allUsersApi({ includeDeleted }),
    queryKey: [...USERS_KEY, { includeDeleted }],
    staleTime: 0,
    gcTime: 5 * 60 * 1000
  });
};

export const useGetUser = (id: string) => {
  return queryOptions({
    queryFn: () => getUserApi(id),
    queryKey: [...USERS_KEY, id],
    enabled: !!id,
  });
};

const useInvalidateUsers = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: USERS_KEY });
    queryClient.invalidateQueries({ queryKey: ["me"] });
  };
};

export const useCreateUser = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: createUserApi, mutationKey: ["create-user"], onSuccess });
};

export const useUpdateUser = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: updateUserApi, mutationKey: ["update-user"], onSuccess });
};

export const useDeleteUser = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: deleteUserApi, mutationKey: ["delete-user"], onSuccess });
};

export const useRestoreUser = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: restoreUserApi, mutationKey: ["restore-user"], onSuccess });
};

export const useAddAuthCard = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: addAuthCardApi, mutationKey: ["auth-card"], onSuccess });
};

export const useUpdateAuthCard = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: updateAuthCardApi, mutationKey: ["auth-card"], onSuccess });
};

export const useRevokeAuthCard = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: revokeAuthCardApi, mutationKey: ["auth-card"], onSuccess });
};

export const useReplaceAuthCard = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: replaceAuthCardApi, mutationKey: ["auth-card"], onSuccess });
};

export const useSetUserActive = () => {
  const onSuccess = useInvalidateUsers();
  return useMutation({ mutationFn: setUserActiveApi, mutationKey: ["set-user-active"], onSuccess });
};

// Nothing cached changes; the temporary password is shown once by the caller.
export const useResetUserPassword = () =>
  useMutation({ mutationFn: resetUserPasswordApi, mutationKey: ["reset-password"] });

// Add card at the kiosk. The dialog polls the request until it leaves WAITING.
export const useStartCardEnrollment = () =>
  useMutation({ mutationFn: startCardEnrollmentApi, mutationKey: ["card-enrollment"] });

export const useGetCardEnrollment = (id: string) =>
  queryOptions({
    queryFn: () => getCardEnrollmentApi(id),
    queryKey: ["card-enrollment", id],
    enabled: !!id,
    staleTime: 0,
    retry: false,
  });

export const useCancelCardEnrollment = () =>
  useMutation({ mutationFn: cancelCardEnrollmentApi, mutationKey: ["card-enrollment-cancel"] });

export const useLiftFreeze = () => {
  const queryClient = useQueryClient();
  const invalidateUsers = useInvalidateUsers();
  const onSuccess = () => {
    invalidateUsers();
    queryClient.invalidateQueries({ queryKey: VIOLATIONS_KEY });
  };
  return useMutation({ mutationFn: liftFreezeApi, mutationKey: ["lift-freeze"], onSuccess });
};

/**
 * Lift several freezes with one audit reason. The backend lifts one freeze per call, so this sends them in
 * parallel and reports how many went through; the rest stay listed and selected for a retry.
 */
export const useLiftFreezes = () => {
  const queryClient = useQueryClient();
  const invalidateUsers = useInvalidateUsers();
  return useMutation({
    mutationKey: ["lift-freezes"],
    mutationFn: async ({ ids, reason }: { ids: string[]; reason: string }) => {
      const results = await Promise.allSettled(ids.map((id) => liftFreezeApi({ id, data: { reason } })));
      const failedIds = ids.filter((_, i) => results[i].status === "rejected");
      return { lifted: ids.length - failedIds.length, failedIds };
    },
    onSettled: () => {
      invalidateUsers();
      queryClient.invalidateQueries({ queryKey: VIOLATIONS_KEY });
    },
  });
};

// ── Students ─────────────────────────────────────────────────────────────────

export const useAllStudents = (includeDeleted = false) => {
  return queryOptions({
    queryFn: () => allStudentsApi({ includeDeleted }),
    queryKey: [...STUDENTS_KEY, { includeDeleted }],
    staleTime: 0,
    gcTime: 5 * 60 * 1000
  });
};

/** One page of the roster; keeps the previous page on screen while the next loads. */
export const useStudentPage = (params: StudentListParams) =>
  queryOptions({
    queryFn: () => listStudentsApi(params),
    queryKey: [...STUDENTS_KEY, "page", params],
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

/** Just the number of students matching the filters (summary cards). */
export const useStudentCount = (params: Omit<StudentListParams, "page" | "pageSize"> = {}) =>
  queryOptions({
    queryFn: () => listStudentsApi({ ...params, page: 1, pageSize: 1 }),
    queryKey: [...STUDENTS_KEY, "count", params],
    select: (page) => page.total,
    staleTime: 30 * 1000,
  });

export const useGetStudent = (id: string) => {
  return queryOptions({
    queryFn: () => getStudentApi(id),
    queryKey: [...STUDENTS_KEY, id],
    enabled: !!id,
  });
};

const useInvalidateStudents = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: STUDENTS_KEY });
  };
};

export const useCreateStudent = () => {
  const onSuccess = useInvalidateStudents();
  return useMutation({ mutationFn: createStudentApi, mutationKey: ["create-student"], onSuccess });
};

export const useUpdateStudent = () => {
  const onSuccess = useInvalidateStudents();
  return useMutation({ mutationFn: updateStudentApi, mutationKey: ["update-student"], onSuccess });
};

export const useDeleteStudent = () => {
  const onSuccess = useInvalidateStudents();
  return useMutation({ mutationFn: deleteStudentApi, mutationKey: ["delete-student"], onSuccess });
};

export const useRestoreStudent = () => {
  const onSuccess = useInvalidateStudents();
  return useMutation({ mutationFn: restoreStudentApi, mutationKey: ["restore-student"], onSuccess });
};

export const useImportStudents = () => {
  const onSuccess = useInvalidateStudents();
  return useMutation({ mutationFn: importStudentsApi, mutationKey: ["import-students"], onSuccess });
};

export const useAllSections = () => {
  return queryOptions({
    queryFn: allSectionsApi,
    queryKey: SECTIONS_KEY,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCreateSection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSectionApi,
    mutationKey: ["create-section"],
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SECTIONS_KEY }),
  });
};

// Students show their section code, so they refresh too.
export const useUpdateSection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSectionApi,
    mutationKey: ["update-section"],
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SECTIONS_KEY });
      queryClient.invalidateQueries({ queryKey: STUDENTS_KEY });
    },
  });
};

// ── Standing and penalties ───────────────────────────────────────────────────

export const useStudentStanding = (id: string) => {
  return queryOptions({
    queryFn: () => getStudentStandingApi(id),
    queryKey: ["standing", id],
    enabled: !!id,
    staleTime: 0,
  });
};

// Resolving any penalty changes the student's standing and counters. Settling a loan's
// liability also lifts the approving instructor's freeze (US-10), so accounts and loans refresh too.
const useInvalidateStanding = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["standing"] });
    queryClient.invalidateQueries({ queryKey: STUDENTS_KEY });
    queryClient.invalidateQueries({ queryKey: USERS_KEY });
    queryClient.invalidateQueries({ queryKey: ["loans"] });
    queryClient.invalidateQueries({ queryKey: VIOLATIONS_KEY });
  };
};

/**
 * GET /violations: the only source of frozen instructors (GET /users has no freeze fields), of what each
 * student owes, and of event-loan liabilities. Admin and tech staff only; pass enabled=false for other roles.
 */
export const useViolations = (enabled = true) =>
  queryOptions({
    queryFn: getViolationsApi,
    queryKey: VIOLATIONS_KEY,
    enabled,
    staleTime: 0,
    gcTime: 5 * 60 * 1000,
  });

export const useClearWarning = () => {
  const onSuccess = useInvalidateStanding();
  return useMutation({ mutationFn: clearWarningApi, mutationKey: ["clear-warning"], onSuccess });
};

export const useClearMark = () => {
  const onSuccess = useInvalidateStanding();
  return useMutation({ mutationFn: clearMarkApi, mutationKey: ["clear-mark"], onSuccess });
};

export const useLiftHold = () => {
  const onSuccess = useInvalidateStanding();
  return useMutation({ mutationFn: liftHoldApi, mutationKey: ["lift-hold"], onSuccess });
};

export const useSettleLiability = () => {
  const onSuccess = useInvalidateStanding();
  return useMutation({ mutationFn: settleLiabilityApi, mutationKey: ["settle-liability"], onSuccess });
};

export const useResetTermWarnings = () => {
  const onSuccess = useInvalidateStanding();
  return useMutation({ mutationFn: resetTermWarningsApi, mutationKey: ["reset-term"], onSuccess });
};

// ── Fingerprint enrollment ───────────────────────────────────────────────────

export const useStartEnrollment = () => {
  return useMutation({
    mutationFn: startEnrollmentApi,
    mutationKey: ["enrollment"],
  });
};

export const useGetEnrollmentSession = (sessionId: string) => {
  return queryOptions({
    queryFn: () => getEnrollmentSessionApi(sessionId),
    queryKey: ["enrollmentSession", sessionId],
    enabled: !!sessionId,
    staleTime: 0,
  });
};

export const useCancelEnrollmentSession = () => {
  return useMutation({
    mutationFn: cancelEnrollmentSessionApi,
    mutationKey: ["enrollmentSession"],
  });
};

export const useStudentFingerprints = (studentId: string) =>
  queryOptions({
    queryFn: () => getStudentFingerprintsApi(studentId),
    queryKey: [...STUDENTS_KEY, studentId, "fingerprints"],
    enabled: !!studentId,
  });

export const useDeleteFingerprint = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteFingerprintApi,
    mutationKey: ["delete-fingerprint"],
    onSuccess: () => queryClient.invalidateQueries({ queryKey: STUDENTS_KEY }),
  });
};
