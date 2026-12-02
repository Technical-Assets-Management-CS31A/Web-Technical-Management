// Web form and request types. Response DTOs and enums live in ./tams.ts
// (PRD 7.2, 7.3 and 7.6) and are re-exported here so screens import from one place.
import type {
  AnomalyStatus,
  AnomalyType,
  AssetCondition,
  AssetStatus,
  AssetType,
  AuditStatus,
  CardStatus,
  EventStatus,
  RecordStatus,
  SessionFailureCode,
  StationType,
  StudentStanding,
  UserRole,
} from "./tams";

export type * from "./tams";

// ── Auth ─────────────────────────────────────────────────────────────────────

export type LoginRequest = {
  email: string;
  password: string;
};

export type LoginResponse = {
  accessToken: string;
  refreshToken?: string;
  role: UserRole;
};

// Team call: not in PRD 6.3; keyed on email since username is gone.
export type ForgotPasswordRequest = {
  email: string;
};

// Team call: backend adds e.g. POST /auth/change-password.
export type ChangePasswordRequest = {
  newPassword: string;
  confirmPassword: string;
};

// ── People ───────────────────────────────────────────────────────────────────

export type UserForm = {
  employeeNo: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  isEventCoordinator: boolean;
  defaultRoomId: string | null;
  password: string;
  confirmPassword: string;            // client-side only
};

export type CreateUserRequest = Omit<UserForm, "confirmPassword">;

export type UpdateUserRequest = Omit<UserForm, "password" | "confirmPassword"> & {
  status: RecordStatus;
};

export type AuthCardRequest = {
  cardUid: string;
  status: CardStatus;
};

export type StudentForm = {
  studentNo: string;
  firstName: string;
  lastName: string;
  sectionId: string;
  status: RecordStatus;
};

export type SectionForm = {
  code: string;
  program: string;
  yearLevel: number;
  schoolYear: string;
  adviserUserId: string | null;
};

// Every clear, lift, settle or resolve action carries a reason.
export type ResolveRequest = {
  reason: string;
};

// POST /liabilities/{id}/settle. receiptNo is required for SETTLED_PAYMENT. amount corrects the
// liability (FR-6.7: editable); leave it out to keep the current amount. notes is the staff reason.
export type SettleLiabilityRequest = {
  status: "SETTLED_PAYMENT" | "SETTLED_REPLACEMENT" | "WAIVED";
  receiptNo: string | null;
  notes: string;
  amount?: number;
};

// POST /loans/{id}/mark-missing (FR-6.7). amount null charges the asset's replacement cost.
export type MarkMissingRequest = {
  amount: number | null;
  note: string;
};

// POST /loans/{id}/return: staff close a loan, e.g. a MISSING item that was found.
export type StaffReturnRequest = {
  note: string;
};

// ── Assets ───────────────────────────────────────────────────────────────────

export type AssetForm = {
  assetCode: string;
  name: string;
  categoryId: string;
  type: AssetType;
  brand: string;
  model: string;
  serialNo: string;
  rfidTagUid: string;
  homeRoomId: string;
  condition: AssetCondition;
  replacementCost: number;
  acquiredAt: string;
  notes: string;
};

// ── Lists ────────────────────────────────────────────────────────────────────

// PRD 6.3: every list endpoint supports page, pageSize, sort and q.
export type ListParams = {
  page: number;
  pageSize: number;
  /** Field name, prefixed with "-" for descending, e.g. "-createdAt" */
  sort?: string;
  q?: string;
};

export type Paged<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type AssetListParams = ListParams & {
  /** Several statuses are sent comma-separated */
  status?: AssetStatus | AssetStatus[];
  condition?: AssetCondition;
  type?: AssetType;
  categoryId?: string;
  /** The asset's home (storage) room. GET /assets has no current-room filter. */
  homeRoomId?: string;
  includeDeleted?: boolean;
};

export type UserListParams = ListParams & {
  role?: UserRole;
  status?: RecordStatus;
  includeDeleted?: boolean;
};

export type StudentListParams = ListParams & {
  sectionId?: string;
  standing?: StudentStanding;
  /** true = at least one finger enrolled, false = none yet */
  enrolled?: boolean;
  includeDeleted?: boolean;
};

// ── Roster import (POST /students:import, FR-9.3) ────────────────────────────

/** One CSV row as the web reads it before upload. */
export type RosterRow = {
  /** 1-based line in the file, header is line 1 */
  line: number;
  studentNo: string;
  firstName: string;
  lastName: string;
  sectionCode: string;
  schoolYear: string;
  /** The section's program, e.g. BSCS */
  program: string;
  /** 1 to 5, kept as text from the file */
  yearLevel: string;
};

export type RosterImportIssue = { line: number | null; studentNo?: string | null; message: string };

/** The backend's import report; fields are optional until the import endpoint is pinned down. */
export type RosterImportResult = {
  created: number | null;
  updated: number | null;
  skipped: number | null;
  sectionsCreated: number | null;
  errors: RosterImportIssue[];
};

// Staff set only MAINTENANCE and RETIRED; IN_STORAGE brings an asset back.
export type StaffAssetStatus = Extract<AssetStatus, "MAINTENANCE" | "RETIRED" | "IN_STORAGE">;

export type AssetCategoryForm = {
  name: string;
  description: string;
  isBorrowable: boolean;
};

// ── Rooms and stations ───────────────────────────────────────────────────────

export type RoomForm = {
  code: string;
  name: string;
  building: string;
  floor: string;
  isStorage: boolean;
  status: RecordStatus;
};

// Health, heartbeat and firmware are reported by the station itself.
export type StationForm = {
  stationCode: string;
  type: StationType;
  roomId: string;
  ipAddress: string;
};

// ── Loans ────────────────────────────────────────────────────────────────────

export type ChangeLoanRoomRequest = {
  destinationRoomId: string;
  reason: string;
};

// ── Kiosk sessions ───────────────────────────────────────────────────────────

/** Ends a kiosk session as FAILED; `reason` is the text the kiosk LCD shows (e.g. "Camera error"). */
export type FailSessionRequest = {
  failureCode: SessionFailureCode;
  reason: string;
};

export type LoanFilters = {
  status?: string;
  roomId?: string;
  approvedBy?: "me";
  assetId?: string;
  eventId?: string;
};

// ── Anomalies (GET /anomalies, FR-4.5) ───────────────────────────────────────

export type AnomalyFilters = {
  /** OPEN+ACKNOWLEDGED is sent as status=active (see anomaly_api.ts) */
  status?: AnomalyStatus | AnomalyStatus[];
  type?: AnomalyType;
  roomId?: string;
};

/** POST /anomalies/{id}/resolve. The server stores the note with the resolver's name (US-09). */
export type ResolveAnomalyRequest = {
  resolutionNote: string;
};

// ── Events (F5) ──────────────────────────────────────────────────────────────

export type EventListParams = ListParams & {
  status?: EventStatus;
  /** ISO time: events that end at or after it */
  from?: string;
  /** ISO time: events that start at or before it */
  to?: string;
};

/** POST and PUT /events. Times are datetime-local strings in the form; the API module sends ISO. */
export type EventForm = {
  title: string;
  venueText: string;
  venueRoomId: string;
  startsAt: string;
  endsAt: string;
  coordinatorUserId: string;
  /** PUT only: SCHEDULED, ACTIVE or CANCELLED (closing is its own action) */
  status?: Exclude<EventStatus, "CLOSED">;
};

/** PUT /loans/{id}/borrower and /events/{id}/borrower: who actually holds event items. */
export type BorrowerRequest = {
  name: string;
  idNo: string;
  /** Staff confirm the person is the student or account the ID number belongs to */
  confirmPossibleMatch?: boolean;
  /** Hands items to a flagged borrower anyway; saved in the audit log */
  overrideReason?: string;
};

// ── Manual loans (E13) and damage ────────────────────────────────────────────

/** POST /loans/manual: staff record a loan while the counter kiosk or the room station is down. */
export type ManualLoanRequest = {
  studentId: string;
  assetIds: string[];
  destinationRoomId: string;
  classLengthMinutes: number;
  /** True when the destination room's station cannot verify the item: no custody check */
  roomStationDown: boolean;
  reason: string;
  paperRef?: string | null;
  /** Base64 JPEG (no data: prefix), up to 2 MB */
  photo?: string | null;
};

/** POST /assets/{id}/damage-liability */
export type DamageLiabilityRequest = {
  loanId: string;
  amount: number;
  notes?: string | null;
};

// ── Inventory audits (F7) ────────────────────────────────────────────────────

export type AuditListParams = ListParams & {
  roomId?: string;
  status?: AuditStatus;
};
