import { api } from "./axios";
import { fetchAllPages, toListQuery, toPaged, unwrap } from "./paging";
import type {
  AuthCardRequest,
  CardEnrollmentDto,
  CardStatus,
  EnrolledFingerDto,
  EnrollmentSessionDto,
  CreateUserRequest,
  ListParams,
  Paged,
  RosterImportIssue,
  RosterImportResult,
  ResolveRequest,
  SectionDto,
  SectionForm,
  SettleLiabilityRequest,
  StudentDto,
  StudentForm,
  StudentListParams,
  StudentStandingDto,
  ViolationsDto,
  UpdateUserRequest,
  UserDto,
  UserListParams,
  UserRole,
} from "../@types/types";

type ListOptions = { includeDeleted?: boolean };

// ── Staff and instructor accounts (users table) ──────────────────────────────

export const listUsersApi = async (params: UserListParams): Promise<Paged<UserDto>> => {
  const response = await api.get("/users", { params: toListQuery(params) });
  return toPaged<UserDto>(response.data, params);
};

// Accounts are a short list (staff plus instructors), so the screen loads them all.
export const allUsersApi = async (
  { role, includeDeleted }: ListOptions & { role?: UserRole } = {},
): Promise<UserDto[]> => fetchAllPages(listUsersApi, { role, includeDeleted, sort: "lastName" });

export const getUserApi = async (id: string): Promise<UserDto> => {
  const response = await api.get(`/users/${id}`);
  return unwrap(response.data);
};

export const createUserApi = async (data: CreateUserRequest): Promise<UserDto> => {
  const response = await api.post("/users", data);
  return unwrap(response.data);
};

export const updateUserApi = async ({ id, data }: { id: string; data: UpdateUserRequest }) => {
  const response = await api.put(`/users/${id}`, data);
  return response.data;
};

// Soft delete: sets deletedAt.
export const deleteUserApi = async (id: string) => {
  const response = await api.delete(`/users/${id}`);
  return response.data;
};

// PUT /users/{id} does not change status: these two do (admin only; the last active admin cannot be deactivated).
export const setUserActiveApi = async ({ id, active }: { id: string; active: boolean }) => {
  const response = await api.post(`/users/${id}/${active ? "activate" : "deactivate"}`);
  return unwrap(response.data);
};

/** Admin only. Signs the user out everywhere and returns a one-time temporary password to hand over. */
export const resetUserPasswordApi = async (id: string): Promise<{ userId: string; temporaryPassword: string }> => {
  const response = await api.post(`/users/${id}/reset-password`);
  return unwrap(response.data);
};

// Team call: restore is not in the PRD.
export const restoreUserApi = async (id: string) => {
  const response = await api.post(`/users/${id}/restore`);
  return response.data;
};

// The backend route is POST /auth-cards with the owner in the body (a new card is always ACTIVE).
export const addAuthCardApi = async ({ userId, data }: { userId: string; data: AuthCardRequest }) => {
  const response = await api.post("/auth-cards", { cardUid: data.cardUid, userId });
  return unwrap(response.data);
};

/** Retires a card as LOST or REVOKED. The row stays as history of who held the UID. */
export const revokeAuthCardApi = async ({ cardId, status }: { cardId: string; status: Exclude<CardStatus, "ACTIVE"> }) => {
  const response = await api.post(`/auth-cards/${cardId}/revoke`, { status });
  return unwrap(response.data);
};

/** Lost or damaged card: retires the old UID and issues a new one to the same person in one step. */
export const replaceAuthCardApi = async (
  { cardId, newCardUid, oldStatus }: { cardId: string; newCardUid: string; oldStatus: Exclude<CardStatus, "ACTIVE"> },
) => {
  const response = await api.post(`/auth-cards/${cardId}/replace`, { newCardUid, oldStatus });
  return unwrap(response.data);
};

export const updateAuthCardApi = async ({ cardId, data }: { cardId: string; data: Pick<AuthCardRequest, "status"> }) => {
  const response = await api.put(`/auth-cards/${cardId}`, data);
  return response.data;
};

// ── Add card at the kiosk (enrollment request, kept in the API's memory) ────

export const startCardEnrollmentApi = async (userId: string): Promise<CardEnrollmentDto> => {
  const response = await api.post("/auth-cards/enrollment", { userId });
  return unwrap(response.data);
};

export const getCardEnrollmentApi = async (id: string): Promise<CardEnrollmentDto> => {
  const response = await api.get(`/auth-cards/enrollment/${id}`);
  return unwrap(response.data);
};

// Safe to call twice.
export const cancelCardEnrollmentApi = async (id: string): Promise<CardEnrollmentDto> => {
  const response = await api.post(`/auth-cards/enrollment/${id}/cancel`);
  return unwrap(response.data);
};

export const liftFreezeApi = async ({ id, data }: { id: string; data: ResolveRequest }) => {
  const response = await api.post(`/freezes/${id}/lift`, data);
  return response.data;
};

// ── Students (roster records, no login) ──────────────────────────────────────

export const listStudentsApi = async (params: StudentListParams): Promise<Paged<StudentDto>> => {
  const response = await api.get("/students", { params: toListQuery(params) });
  return toPaged<StudentDto>(response.data, params);
};

export const allStudentsApi = async ({ includeDeleted }: ListOptions = {}): Promise<StudentDto[]> =>
  fetchAllPages(listStudentsApi, { includeDeleted });

export const getStudentApi = async (id: string): Promise<StudentDto> => {
  const response = await api.get(`/students/${id}`);
  return unwrap(response.data);
};

export const createStudentApi = async (data: StudentForm): Promise<StudentDto> => {
  const response = await api.post("/students", data);
  return unwrap(response.data);
};

export const updateStudentApi = async ({ id, data }: { id: string; data: StudentForm }) => {
  const response = await api.put(`/students/${id}`, data);
  return response.data;
};

export const deleteStudentApi = async (id: string) => {
  const response = await api.delete(`/students/${id}`);
  return response.data;
};

export const restoreStudentApi = async (id: string) => {
  const response = await api.post(`/students/${id}/restore`);
  return response.data;
};

const num = (value: unknown) => (typeof value === "number" ? value : null);

/**
 * The import report shape is not in the PRD yet. Accepts counts named
 * created/inserted, updated, skipped and an errors (or rowErrors) list.
 */
const toImportResult = (body: unknown): RosterImportResult => {
  const root = (body ?? {}) as Record<string, unknown>;
  const data = (root.data && typeof root.data === "object" ? root.data : root) as Record<string, unknown>;
  const rawErrors = (data.errors ?? data.rowErrors ?? []) as unknown[];
  const errors: RosterImportIssue[] = Array.isArray(rawErrors)
    ? rawErrors.map((e) => {
        const err = (e ?? {}) as Record<string, unknown>;
        return {
          line: num(err.line) ?? num(err.row) ?? num(err.rowNumber),
          studentNo: (err.studentNo as string | undefined) ?? null,
          message: String(err.message ?? err.detail ?? err.error ?? e),
        };
      })
    : [];
  return {
    created: num(data.created) ?? num(data.inserted) ?? num(data.createdCount),
    updated: num(data.updated) ?? num(data.updatedCount),
    skipped: num(data.skipped) ?? num(data.skippedCount),
    sectionsCreated: num(data.sectionsCreated),
    errors,
  };
};

// CSV upload (FR-9.3). Columns: studentNo, firstName, lastName, sectionCode, schoolYear.
export const importStudentsApi = async (formData: FormData): Promise<RosterImportResult> => {
  const response = await api.post("/students:import", formData);
  return toImportResult(response.data);
};

// The backend caps pageSize at 100, so walk the pages instead of asking for one big page.
const sectionPage = async (params: Pick<ListParams, "page" | "pageSize">): Promise<Paged<SectionDto>> => {
  const response = await api.get("/sections", { params: { ...params, sort: "code" } });
  return toPaged<SectionDto>(response.data, params);
};

export const allSectionsApi = (): Promise<SectionDto[]> => fetchAllPages(sectionPage, {});

export const createSectionApi = async (data: SectionForm): Promise<SectionDto> => {
  const response = await api.post("/sections", data);
  return unwrap(response.data);
};

export const updateSectionApi = async ({ id, data }: { id: string; data: SectionForm }): Promise<SectionDto> => {
  const response = await api.put(`/sections/${id}`, data);
  return unwrap(response.data);
};

// ── Standing and penalty resolution ──────────────────────────────────────────

// Frozen instructors only come from here; GET /users carries no freeze fields.
export const getViolationsApi = async (): Promise<ViolationsDto> => {
  const response = await api.get("/violations");
  return unwrap(response.data);
};

export const getStudentStandingApi = async (id: string): Promise<StudentStandingDto> => {
  const response = await api.get(`/students/${id}/standing`);
  return unwrap(response.data);
};

export const clearWarningApi = async ({ id, data }: { id: string; data: ResolveRequest }) => {
  const response = await api.post(`/warnings/${id}/clear`, data);
  return response.data;
};

export const clearMarkApi = async ({ id, data }: { id: string; data: ResolveRequest }) => {
  const response = await api.post(`/marks/${id}/clear`, data);
  return response.data;
};

export const liftHoldApi = async ({ id, data }: { id: string; data: ResolveRequest }) => {
  const response = await api.post(`/holds/${id}/lift`, data);
  return response.data;
};

export const settleLiabilityApi = async ({ id, data }: { id: string; data: SettleLiabilityRequest }) => {
  const response = await api.post(`/liabilities/${id}/settle`, data);
  return response.data;
};

export const resetTermWarningsApi = async (data: ResolveRequest) => {
  const response = await api.post("/warnings/reset-term", data);
  return response.data;
};

// ── Fingerprint enrollment (kiosk ENROLLMENT session started by an admin) ────

// Staff routes under /enrollment/sessions. The /kiosk/... routes are for the kiosk device itself
// (they need its X-Station-Code header) and refuse a browser with STATION_NOT_AUTHENTICATED.
export const startEnrollmentApi = async (
  data: { studentId: string; stationId: string; fingerIndex: number },
): Promise<EnrollmentSessionDto> => {
  const response = await api.post("/enrollment/sessions", data);
  return unwrap(response.data);
};

export const getEnrollmentSessionApi = async (sessionId: string): Promise<EnrollmentSessionDto> => {
  const response = await api.get(`/enrollment/sessions/${sessionId}`);
  return unwrap(response.data);
};

export const cancelEnrollmentSessionApi = async (sessionId: string): Promise<EnrollmentSessionDto> => {
  const response = await api.post(`/enrollment/sessions/${sessionId}/cancel`);
  return unwrap(response.data);
};

/** Deletes one enrolled finger's template (fingerIndex 0-9, as the enrolled list reports it). */
export const deleteFingerprintApi = async ({ studentId, fingerIndex }: { studentId: string; fingerIndex: number }) => {
  const response = await api.delete(`/students/${studentId}/fingerprints/${fingerIndex}`);
  return response.data;
};

export const getStudentFingerprintsApi = async (studentId: string): Promise<EnrolledFingerDto[]> => {
  const response = await api.get(`/students/${studentId}/fingerprints`);
  return unwrap<{ items: EnrolledFingerDto[] }>(response.data).items ?? [];
};
