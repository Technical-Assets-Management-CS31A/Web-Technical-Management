import { isAxiosError } from "axios";
import { api } from "./axios";
import { fetchAllPages, toListQuery, toPaged, unwrap } from "./paging";
import type {
  ApprovalDto,
  BorrowerCheckDto,
  BorrowerRequest,
  ChangeLoanRoomRequest,
  CheckoutSessionDto,
  FailSessionRequest,
  DashboardSummaryDto,
  LoanDto,
  LoanFilters,
  ManualLoanRequest,
  MarkMissingRequest,
  ListParams,
  Paged,
  RoomOccupancyDto,
  StaffReturnRequest,
  StationHealthDto,
} from "../@types/types";

const loan_end_point = "/loans";

// Loans are created only by a kiosk session; the web lists and manages them.

export const listLoansApi = async (params: LoanFilters & ListParams): Promise<Paged<LoanDto>> => {
  const response = await api.get(loan_end_point, { params: toListQuery(params) });
  return toPaged<LoanDto>(response.data, params);
};

/** Every loan matching the filters, fetched page by page so a paged response does not hide loans. */
export const allLoansApi = async (filters: LoanFilters = {}): Promise<LoanDto[]> =>
  fetchAllPages(listLoansApi, filters);

/**
 * GET /loans/{id} answers `{ loan, approval, ledger }`, not a bare loan: the summary row sits under
 * `loan` and the single instructor approval beside it. Flatten it into the LoanDto the page reads.
 * A bare loan (older backends) passes through unchanged.
 */
export const toLoanDetail = (body: unknown): LoanDto => {
  const data = unwrap<Record<string, unknown>>(body);
  if (!data || typeof data !== "object" || !("loan" in data) || !data.loan) return data as unknown as LoanDto;
  const approval = data.approval as ApprovalDto | null | undefined;
  return { ...(data.loan as LoanDto), approvals: approval ? [approval] : [] };
};

export const getLoanApi = async (id: string): Promise<LoanDto> => {
  const response = await api.get(`${loan_end_point}/${id}`);
  return toLoanDetail(response.data);
};

// FR-6.7: declares the loan MISSING and issues a liability (replacement cost unless an amount is given).
export const markLoanMissingApi = async ({ id, data }: { id: string; data: MarkMissingRequest }) => {
  const response = await api.post(`${loan_end_point}/${id}/mark-missing`, data);
  return response.data;
};

// Staff close an open loan from the web, including a MISSING one whose item was found (PRD 4.2).
export const staffReturnLoanApi = async ({ id, data }: { id: string; data: StaffReturnRequest }) => {
  const response = await api.post(`${loan_end_point}/${id}/return`, data);
  return response.data;
};

// The backend names the reason "note" (ChangeRoomRequest); sending "reason" dropped it from the audit log.
export const changeLoanRoomApi = async ({ id, data }: { id: string; data: ChangeLoanRoomRequest }) => {
  const response = await api.put(`${loan_end_point}/${id}/room`, { destinationRoomId: data.destinationRoomId, note: data.reason });
  return response.data;
};

/** Event loans only, while ACTIVE and before the item reached its venue: cancels the loan (status CANCELLED). */
export const voidLoanApi = async ({ id, reason }: { id: string; reason: string }): Promise<LoanDto> => {
  const response = await api.post(`${loan_end_point}/${id}/void`, { reason });
  return toLoanDetail(response.data);
};

/** E13: staff record loans while the counter kiosk or room station is down. One loan per asset. */
export const createManualLoanApi = async (data: ManualLoanRequest): Promise<LoanDto[]> => {
  const response = await api.post(`${loan_end_point}/manual`, data);
  return unwrap<{ items?: LoanDto[] }>(response.data).items ?? [];
};

/**
 * The checkout photo. photoUrl (/api/loans/{id}/photo) needs the session's token, which an <img src>
 * cannot send, so it is fetched as a blob and shown through an object URL.
 */
export const loanPhotoApi = async (id: string): Promise<Blob> => {
  const response = await api.get(`${loan_end_point}/${id}/photo`, { responseType: "blob" });
  return response.data;
};

// ── Event loan borrowers ─────────────────────────────────────────────────────

/** Looks up a borrower before saving: roster match and open problems (holds, liabilities). Nothing is saved. */
export const checkBorrowerApi = async ({ name, idNo }: { name: string; idNo: string }): Promise<BorrowerCheckDto> => {
  const response = await api.get("/borrowers/check", { params: { name, idNo } });
  return unwrap(response.data);
};

export const setLoanBorrowerApi = async ({ id, data }: { id: string; data: BorrowerRequest }): Promise<{ loan: LoanDto }> => {
  const response = await api.put(`${loan_end_point}/${id}/borrower`, data);
  return unwrap(response.data);
};

// ── Live board ───────────────────────────────────────────────────────────────

// Team call: one summary endpoint instead of several calls.
export const dashboardSummaryApi = async (): Promise<DashboardSummaryDto> => {
  const response = await api.get("/dashboard/summary");
  return unwrap(response.data);
};

export const roomOccupancyApi = async (roomId: string): Promise<RoomOccupancyDto> => {
  const response = await api.get(`/rooms/${roomId}/occupancy`);
  return unwrap(response.data);
};

type StationHealthItem = Omit<StationHealthDto, "stationId"> & { id?: string; stationId?: string };

// The backend returns { counts, asOf, stations: [...] } and names the id "id"; a plain array is accepted too.
export const stationHealthApi = async (): Promise<StationHealthDto[]> => {
  const response = await api.get("/stations/health");
  const body = unwrap<StationHealthItem[] | { stations?: StationHealthItem[] }>(response.data);
  const rows = Array.isArray(body) ? body : (body?.stations ?? []);
  return rows.map(({ id, stationId, ...rest }) => ({ ...rest, stationId: stationId ?? id ?? "" }));
};

// ── Kiosk sessions ───────────────────────────────────────────────────────────

// The backend has no staff-facing list of active kiosk sessions yet (its /kiosk routes use station auth).
// A 404 is read as "not available": an empty list, and no more requests for the rest of the page's life.
let kioskSessionListMissing = false;

export const activeKioskSessionsApi = async (): Promise<CheckoutSessionDto[]> => {
  if (kioskSessionListMissing) return [];
  try {
    const response = await api.get("/kiosk/sessions", { params: { active: true } });
    return unwrap<CheckoutSessionDto[] | undefined>(response.data) ?? [];
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) {
      kioskSessionListMissing = true;
      return [];
    }
    throw error;
  }
};

// PRD 6.2 step 5. Used to read a session's final result after it leaves the active list.
export const getKioskSessionApi = async (id: string): Promise<CheckoutSessionDto> => {
  const response = await api.get(`/kiosk/sessions/${id}`);
  return unwrap(response.data);
};

// The counter computer's USB webcam supplies the checkout photo (team decision, 28 Oct).
export const uploadSessionPhotoApi = async ({ sessionId, photo }: { sessionId: string; photo: File }) => {
  const body = new FormData();
  body.append("photo", photo);
  const response = await api.post(`/kiosk/sessions/${sessionId}/photo`, body, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

// Team call: the PRD has no endpoint for this. After the photo retry fails, the session ends FAILED
// with failure_code PHOTO_FAILED and the kiosk LCD shows "Camera error / Borrow denied / See lab staff".
export const failKioskSessionApi = async ({ sessionId, data }: { sessionId: string; data: FailSessionRequest }) => {
  const response = await api.post(`/kiosk/sessions/${sessionId}/fail`, data);
  return response.data;
};
