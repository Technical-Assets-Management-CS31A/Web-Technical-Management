// TAMS data contract (PRD sections 7.2, 7.3 and 7.6), shared with the backend.
// JSON is camelCase, enums are UPPER_SNAKE, times are ISO 8601 UTC.
// These types replace the old models in ./types.ts screen by screen.

// ── Enums ────────────────────────────────────────────────────────────────────

export type UserRole = "ADMIN" | "TECH_STAFF" | "CUSTODIAN" | "INSTRUCTOR";
export type RecordStatus = "ACTIVE" | "INACTIVE";
export type CardStatus = "ACTIVE" | "LOST" | "REVOKED";
export type StudentStanding = "GOOD" | "WARNED" | "BLOCKED";
export type AssetType = "BORROWABLE" | "FIXED";
export type AssetStatus =
  | "IN_STORAGE" | "AT_COUNTER" | "IN_TRANSIT" | "IN_ROOM_VERIFIED"
  | "LOCATION_ANOMALY" | "OVERDUE" | "MISSING" | "MAINTENANCE" | "RETIRED";
export type AssetCondition = "GOOD" | "FAIR" | "DAMAGED";
export type LoanType = "STANDARD" | "EVENT" | "MANUAL";   // MANUAL: recorded from the web while a station is down (E13)
export type LoanStatus = "ACTIVE" | "OVERDUE" | "RETURNED" | "MISSING" | "CANCELLED";   // CANCELLED: a voided event loan
export type CustodyState = "AWAITING_ARRIVAL" | "VERIFIED" | "ANOMALY" | "NOT_REQUIRED";
export type ClassLengthMinutes = 90 | 120 | 150 | 180;
export type SessionType = "CHECKOUT" | "RETURN" | "EVENT_BATCH" | "EVENT_RETURN" | "ENROLLMENT";
export type SessionStatus =
  | "AWAITING_FINGERPRINT" | "AWAITING_ASSET" | "AWAITING_PHOTO" | "AWAITING_APPROVAL"
  | "AWAITING_CONFIRM" | "COMPLETED" | "DECLINED" | "CANCELLED" | "EXPIRED" | "FAILED";
export type ApprovalDecision = "PENDING" | "APPROVED" | "DECLINED" | "EXPIRED";
export type PenaltyStatus = "ACTIVE" | "CLEARED";
export type PenaltyReason = "LATE_ARRIVAL_LIMIT" | "OVERDUE" | "MISSING";
export type LiabilityStatus = "OUTSTANDING" | "SETTLED_PAYMENT" | "SETTLED_REPLACEMENT" | "WAIVED";
export type LiabilityReason = "MISSING" | "DAMAGE";
export type StationType = "COUNTER_KIOSK" | "ROOM_STATION";
export type StationHealth = "ONLINE" | "WARNING" | "OFFLINE";
export type AnomalyType = "TRANSIT_TIMEOUT" | "WRONG_ROOM" | "UNBORROWED_TAP";
export type AnomalyStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
export type EventStatus = "SCHEDULED" | "ACTIVE" | "CLOSED" | "CANCELLED";
export type RoomScanResult = "VERIFIED" | "VERIFIED_LATE" | "WRONG_ROOM" | "NOT_BORROWED" | "UNKNOWN_TAG";
export type LedgerEvent =
  | "CHECKOUT" | "ROOM_VERIFIED" | "LATE_ARRIVAL_WARNING" | "RETURN"
  | "OVERDUE" | "MARKED_MISSING" | "SETTLED";
export type AuditResult = "MATCHED" | "MISSING" | "MISPLACED" | "UNKNOWN";
export type AuditStatus = "IN_PROGRESS" | "COMPLETED" | "SIGNED_OFF";

// Stable kiosk failure codes; map to text in the UI.
export type SessionFailureCode = "STUDENT_BLOCKED" | "PHOTO_FAILED" | "INSTRUCTOR_FROZEN" | (string & {});

// ── Shared references ────────────────────────────────────────────────────────

type Ref = { id: string; fullName: string };
type RoomRef = { id: string; code: string; name: string };
type AssetRef = { id: string; assetCode: string; name: string };

// ── People ───────────────────────────────────────────────────────────────────

export interface AuthCardDto {
  id: string;
  cardUid: string;
  userId?: string;
  status: CardStatus;
  issuedAt: string;
}

// Add card at the kiosk: the next card tapped on an idle counter kiosk goes to this user.
export type CardEnrollmentStatus = "WAITING" | "COMPLETED" | "CANCELLED" | "EXPIRED";

export interface CardEnrollmentDto {
  id: string;
  userId: string;
  userName: string;                         // "First Last"
  email: string;
  status: CardEnrollmentStatus;
  expiresAt: string;                        // 90 seconds after start
  card: AuthCardDto | null;                 // set once COMPLETED
  lastError: { code: string; detail: string } | null; // why the last tap was refused (still WAITING)
}

// Scan tag at the kiosk (POST /assets/tag-scan): the next tag tapped on an idle counter kiosk is read
// and handed back. Nothing is saved; the asset form saves the UID with POST/PUT /assets.
export interface TagScanDto {
  id: string;
  assetId: string | null;                   // the asset being edited, or null for a new one
  label: string;                            // shown on the kiosk LCD
  status: CardEnrollmentStatus;
  expiresAt: string;                        // 90 seconds after start
  tagUid: string | null;                    // normalized UID once COMPLETED
  lastError: { code: string; detail: string } | null; // why the last tap was refused (still WAITING)
}

export interface UserDto {                  // replaces TUsers + TTeacher
  id: string;
  employeeNo: string;
  firstName: string;
  lastName: string;
  email: string;
  role: UserRole;
  isEventCoordinator: boolean;
  defaultRoomId: string | null;             // instructors
  status: RecordStatus;
  // No freeze fields: GET /users does not send them. Active freezes come from GET /violations (instructors[]).
  // All cards, newest first, every status. A list on GET /users and /users/{id};
  // null on POST/PUT /users and GET /auth/me, so never cache a write response as-is.
  authCards?: AuthCardDto[] | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SectionDto {
  id: string;
  code: string;                             // BSCS-2A
  program: string;
  yearLevel: number;
  schoolYear: string;                       // 2026-2027
  adviserUserId?: string | null;
}

export interface StudentDto {               // replaces TStudent, StudentDetails
  id: string;
  studentNo: string;
  firstName: string;
  lastName: string;
  section: SectionDto;
  standing: StudentStanding;
  activeWarningCount: number;
  activeMarkCount: number;
  hasActiveHold: boolean;
  enrolledFingerCount: number;              // templates are never sent to the web
  status: RecordStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

// ── Penalties ────────────────────────────────────────────────────────────────

export interface LateArrivalWarningDto {
  id: string;
  loanId: string;
  anomalyId?: string | null;
  warningNo: number;                        // 1, 2, 3, 4+
  schoolTerm: string;
  triggeredPenalty: boolean;
  status: PenaltyStatus;
  issuedAt: string;
}

export interface NonComplianceMarkDto {
  id: string;
  loanId: string;
  reason: PenaltyReason;
  status: PenaltyStatus;
  issuedAt: string;
}

export interface ProfileHoldDto {
  id: string;
  loanId: string;
  status: PenaltyStatus;
  placedAt: string;
}

export interface LiabilityDto {
  id: string;
  loanId: string;
  amount: number;                           // PHP, from asset replacementCost
  status: LiabilityStatus;
  receiptNo: string | null;
  reason?: LiabilityReason;
  settledAt?: string | null;
  notes?: string | null;
}

// GET /violations: the Violations screen in one call. Only active penalties are listed.
export interface ViolationFreezeDto {
  id: string;
  reason: PenaltyReason;                    // OVERDUE or MISSING
  frozenAt: string;
  loanId: string;
  loanNo: string;
}

export interface FrozenInstructorDto {
  id: string;                               // the instructor's user id
  fullName: string;
  freezes: ViolationFreezeDto[];            // newest first
}

export interface ViolationStudentDto {
  id: string;
  studentNo: string;
  fullName: string;
  sectionCode: string;
  standing: StudentStanding;
  activeWarningCount: number;
  activeMarkCount: number;
  hasActiveHold: boolean;
  outstandingLiabilities: number;
}

export interface OtherLiabilityDto {        // event loans: owed by a coordinator or an outside borrower
  id: string;
  loanId: string;
  loanNo: string;
  amount: number;
  reason: LiabilityReason;
  liableUserId: string | null;
  liableName: string | null;
  borrowerIdNo: string | null;
}

export interface ViolationsDto {
  students: ViolationStudentDto[];
  instructors: FrozenInstructorDto[];
  otherLiabilities: OtherLiabilityDto[];
}

export interface StudentStandingDto {       // replaces TBlockStatus
  studentId: string;
  standing: StudentStanding;
  warnings: LateArrivalWarningDto[];
  marks: NonComplianceMarkDto[];
  holds: ProfileHoldDto[];
  liabilities: LiabilityDto[];
}

// ── Places and devices ───────────────────────────────────────────────────────

export interface RoomDto {
  id: string;
  code: string;                             // CL10
  name: string;
  building: string;
  floor: string;
  isStorage: boolean;
  status: RecordStatus;
  deletedAt: string | null;
}

export interface StationDto {
  id: string;
  stationCode: string;                      // KIOSK-01, RS-CL10
  type: StationType;
  roomId: string;
  health: StationHealth;
  lastHeartbeatAt: string | null;
  firmwareVersion: string | null;
  ipAddress: string | null;
  name?: string;
  status?: RecordStatus;
  /** Room stations authenticate with a key; counter kiosks hold none. */
  hasKey?: boolean;
  /** The plain key, sent only once: on create and on POST /stations/{id}/rotate-key. */
  key?: string | null;
  deletedAt: string | null;
}

// ── Assets ───────────────────────────────────────────────────────────────────

export interface AssetCategoryDto {
  id: string;
  name: string;
  description: string | null;
  isBorrowable: boolean;
}

export interface AssetDto {                 // replaces TItemList
  id: string;
  assetCode: string;                        // LP-014
  name: string;
  category: { id: string; name: string; isBorrowable: boolean };
  type: AssetType;
  brand: string | null;
  model: string | null;
  serialNo: string | null;
  rfidTagUid: string | null;                // uppercase hex, required for BORROWABLE
  homeRoomId: string;
  currentRoomId: string | null;
  status: AssetStatus;
  condition: AssetCondition;
  replacementCost: number;                  // PHP
  acquiredAt: string | null;
  notes: string | null;
  /** Set when a photo was uploaded (GET /assets/{id}/image serves it). */
  imageFileId?: string | null;
  /** Only on the PUT response that marks the asset DAMAGED: who had it last, for a damage liability. */
  lastBorrower?: LastBorrowerDto | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LastBorrowerDto {
  loan: { id: string; loanNo: string; type: LoanType; status: LoanStatus; checkedOutAt: string; returnedAt: string | null };
  borrower:
    | { kind: "STUDENT"; studentId: string; name: string; idNo: string }
    | { kind: "EVENT_BORROWER"; name: string; idNo: string | null }
    | { kind: "COORDINATOR"; userId: string; name: string; idNo: string };
  hasLiability: boolean;
  hasDamageLiability: boolean;
  hasMissingLiability: boolean;
}

// ── Loans ────────────────────────────────────────────────────────────────────

export interface ApprovalDto {
  id: string;
  instructor: Ref;
  decision: ApprovalDecision;
  destinationRoomId: string | null;
  classLengthMinutes: ClassLengthMinutes | null;
  requestedAt: string;
  decidedAt: string | null;
  decidedDevice: string | null;
}

export interface LoanDto {                  // PRD 7.6, replaces all lent-item types
  id: string;
  loanNo: string;                           // L-2026-000123
  type: LoanType;
  status: LoanStatus;
  custodyState: CustodyState;
  asset: AssetRef & { status: AssetStatus };
  student: { id: string; studentNo: string; fullName: string; sectionCode: string } | null;
  approvedBy: Ref | null;                   // instructor
  destinationRoom: RoomRef | null;
  checkedOutAt: string;
  transitDeadlineAt: string | null;
  verifiedAt: string | null;
  classLengthMinutes: ClassLengthMinutes | null;
  classEndsAt: string;
  graceMinutes: number;
  dueAt: string;
  returnedAt: string | null;
  photoUrl: string | null;                  // counter webcam photo
  lateArrivalWarningNo: number | null;
  notes?: string | null;
  event?: { id: string; title: string } | null;
  coordinator?: Ref | null;
  approvals?: ApprovalDto[];
  /** Event loans: who actually holds the items (PUT /loans/{id}/borrower). */
  borrower?: LoanBorrowerDto | null;
  /** Manual loans: the staff member who recorded it, and why the kiosk was bypassed. */
  createdBy?: Ref | null;
  manualReason?: string | null;
  manualRef?: string | null;
  overdueAt?: string | null;
  missingAt?: string | null;
}

export interface LoanBorrowerDto {
  name: string;
  idNo: string;
  studentId: string | null;
}

// ── Kiosk sessions ───────────────────────────────────────────────────────────

export interface CheckoutSessionDto {       // replaces TBorrowSession, TReturnSession, TStudentRfidSession
  id: string;
  type: SessionType;
  status: SessionStatus;
  station: { id: string; stationCode: string };
  instructor: Ref | null;
  student: Ref | null;
  asset: AssetRef | null;
  photoUrl: string | null;
  destinationRoom: RoomRef | null;
  classLengthMinutes: number | null;
  fingerprintAttempts: number;              // max 3
  lcdLines: [string, string, string, string];
  failureCode: SessionFailureCode | null;
  loanId: string | null;
  eventId: string | null;
  createdAt: string;
  expiresAt: string;
  completedAt: string | null;
}

/** Staff view of a fingerprint ENROLLMENT session (GET /enrollment/sessions/{id}). */
export interface EnrollmentSessionDto {
  id: string;
  status: SessionStatus;
  studentId: string;
  stationId: string;
  fingerIndex: number;                      // 0–9
  failureCode: string | null;
  createdAt: string;
  expiresAt: string;
  completedAt: string | null;
}

/** GET /students/{id}/fingerprints; templates are never returned. */
export interface EnrolledFingerDto {
  fingerIndex: number;
  sensorModel: string | null;
  qualityScore: number | null;
  enrolledAt: string;
}

// ── Admin reports (GET /reports, GET /reports/{key}; ADMIN only) ──────────────

export type ReportKey = "loans" | "anomalies" | "violations" | "kiosk" | "stations" | "audits" | "events";

/** Minutes and money are plain decimals; which stat is which is known from the report key and position. */
export interface ReportStat { label: string; value: number }
/** Enum labels are UPPER_SNAKE API values; room names are plain text. Rows come largest first. */
export interface ReportCount { label: string; count: number }

export interface ReportCardDto {
  key: ReportKey;
  title: string;
  description: string;
  headline: ReportStat;
}

export interface ReportListDto {
  from: string;
  to: string;
  reports: ReportCardDto[];
}

export interface ReportDetailDto {
  key: ReportKey;
  title: string;
  description: string;
  from: string;
  to: string;
  /** stats[0] is always the headline the list shows. */
  stats: ReportStat[];
  breakdowns: Record<string, ReportCount[]>;
}

// ── Events, anomalies, audits ────────────────────────────────────────────────

export interface EventDto {                 // GET /events items (EventEndpoints.Dto)
  id: string;
  title: string;
  venueText: string;
  venueRoomId: string | null;
  startsAt: string;
  endsAt: string;
  /** fullName is null on create/update/close responses; the list and detail fill it. */
  coordinator: { id: string; fullName: string | null };
  status: EventStatus;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventDetailDto {           // GET /events/{id}
  event: EventDto;
  loanCounts: { total: number; open: number; returned: number; cancelled: number };
  loans: LoanDto[];
}

/** "Start borrowing" / "Start return": the idle kiosk waits for the coordinator's card (POST /events/{id}/kiosk). */
export interface EventKioskDto {
  id: string;
  eventId: string;
  kind: "EVENT_BATCH" | "EVENT_RETURN";
  title: string;
  status: "WAITING" | "COMPLETED" | "CANCELLED" | "EXPIRED";
  expiresAt: string;
  /** The kiosk session the card opened; set once COMPLETED. */
  sessionId: string | null;
  lastError: { code: string; detail: string } | null;
}

export interface AnomalyDto {
  id: string;
  type: AnomalyType;
  status: AnomalyStatus;
  asset: AssetRef;
  loan: { id: string; loanNo: string } | null;
  room: RoomRef | null;
  station: { id: string; stationCode: string } | null;
  resolutionNote: string | null;
  createdAt: string;
  // PRD anomalies table: detected_at, acknowledged_by/at, resolved_by/at. Optional until TAMS-95 sends them all.
  detectedAt?: string;
  acknowledgedBy?: Ref | null;
  acknowledgedAt?: string | null;
  resolvedBy?: Ref | null;
  resolvedAt?: string | null;
}

export interface AuditItemDto {             // one line of GET /audits/{id}
  id: string;
  result: AuditResult;
  assetId: string | null;
  assetCode: string | null;
  name: string | null;
  scannedValue: string;
  scannedAt: string;
  syncedAt: string;
}

export interface AuditDto {                 // F7 physical inventory audit (InventoryAuditEndpoints.Dto)
  id: string;
  roomId: string;
  source: string;                           // MOBILE, WEB, EXTERNAL_IMPORT
  status: AuditStatus;
  startedByUserId: string;
  startedAt: string;
  completedAt: string | null;
  signedOffByUserId: string | null;
  signedOffAt: string | null;
  expectedCount: number | null;
  matchedCount: number | null;
  missingCount: number | null;
  misplacedCount: number | null;
  unknownCount: number | null;
  importFileId: string | null;
}

export interface AuditDetailDto {
  audit: AuditDto;
  items: AuditItemDto[];
}

export interface RosterItemDto {            // GET /rooms/{id}/roster items
  id: string;
  assetCode: string;
  name: string;
  category: string;
  type: AssetType;
  status: AssetStatus;
  serialNo: string | null;
  qrPayload: string;
}

export interface RoomRosterDto {
  room: RoomRef;
  items: RosterItemDto[];
  downloadedAt?: string;
  moved?: number;
}

export interface AuditScanResultDto {
  clientScanId: string;
  result: AuditResult;
  assetId: string | null;
  duplicate: boolean;
  assetCode?: string | null;
  name?: string | null;
}

export interface AuditScanBatchDto {
  auditId: string;
  accepted: number;
  duplicates: number;
  results: AuditScanResultDto[];
}

// ── Logs ─────────────────────────────────────────────────────────────────────

export interface LedgerEntryDto {           // append-only transaction_ledger row
  id: string;
  event: LedgerEvent;
  loanId: string;
  asset: AssetRef;
  student: Ref | null;
  instructor: Ref | null;
  actor: (Ref & { role: UserRole }) | null;
  actorStation: { id: string; stationCode: string } | null;
  photoUrl: string | null;
  approvalDecidedAt: string | null;
  details: Record<string, unknown> | null;
  occurredAt: string;
}

export interface AuditLogEntryDto {         // GET /audit-log items, exactly as the backend sends them
  id: number;                               // sequential bigint
  actorUserId: string | null;               // staff who acted; null for kiosk and system rows
  actorStationId: string | null;            // kiosk or room station that acted
  action: string;
  entityType: string;
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
}

/** Who wrote an audit row, resolved from actorUserId / actorStationId for display. */
export interface AuditActor {
  id: string | null;
  fullName: string;
  role: UserRole | null;
  kind: "user" | "station" | "system";
}

/** An audit row as the screens use it: the id as a string for URLs, and the actor resolved to a name. */
export interface AuditLogEntry extends Omit<AuditLogEntryDto, "id"> {
  id: string;
  actor: AuditActor;
}

export interface RoomScanDto {
  id: string;
  stationId: string;
  tagUid: string;
  result: RoomScanResult;
  scannedAt: string;
}

// ── Dashboard ────────────────────────────────────────────────────────────────

// GET /rooms/{id}/occupancy. Items are flat (assetCode, assetName), not a nested asset object.
export interface RoomOccupancyVerifiedItem {
  loanId: string;
  loanNo: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  loanStatus: LoanStatus;
  verifiedAt: string | null;
  dueAt: string;
}

export interface RoomOccupancyIncomingItem {
  loanId: string;
  loanNo: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  transitDeadlineAt: string | null;
  secondsLeft: number | null;
}

export interface RoomOccupancyDto {
  roomId: string;
  code: string;
  name: string;
  verifiedCount: number;
  incomingCount: number;
  openAnomalyCount: number;
  verified: RoomOccupancyVerifiedItem[];
  incoming: RoomOccupancyIncomingItem[];
  anomalies: unknown[];
}

export interface StationHealthDto {
  stationId: string;
  stationCode: string;
  health: StationHealth;
  lastHeartbeatAt: string | null;
  firmwareVersion: string | null;
}

export interface DashboardSummaryDto {      // replaces TSummary
  totalAssets: number;
  atCounter: number;
  inTransit: number;
  inRoomVerified: number;
  locationAnomaly: number;
  overdue: number;
  openAnomalies: number;
}

// ── Settings and notifications ───────────────────────────────────────────────

export interface SystemSettingDto {         // business rules from PRD 4.1
  key: string;                              // e.g. transit window, grace minutes, warning limit
  value: string;
}

export interface NotificationDto {          // GET /notifications items (the signed-in user's own)
  id: string;
  type: string;                             // "LATE_ARRIVAL_WARNING", "LOAN_OVERDUE", "BORROWER_FLAGGED", ...
  title: string;
  body: string;
  payload: Record<string, unknown> | null;
  loanId: string | null;
  studentId: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationPageDto {
  items: NotificationDto[];
  page: number;
  pageSize: number;
  total: number;
  unreadCount: number;
}

// ── Borrower checks (event loans) and data retention ────────────────────────

export interface BorrowerFlagDto { code: string; detail: string }

export interface BorrowerCheckDto {         // GET /borrowers/check and the check on a 409
  /** STUDENT: name and number match a roster student; POSSIBLE_MATCH: the number belongs to someone else; NONE: an outsider. */
  match: "NONE" | "STUDENT" | "POSSIBLE_MATCH" | (string & {});
  candidate: { kind: "STUDENT" | "USER" | (string & {}); id: string; idNo: string; fullName: string } | null;
  flags: BorrowerFlagDto[];
}

export interface PurgeResultDto {           // POST /data-retention/purge-*
  purgeId: string;
  kind: string;
  purgedAt: string;
  purgedByUserId: string | null;
  counts: Record<string, number>;
  summaryUrl: string;
}

// SignalR events for staff dashboards (PRD 6.4).
export interface AssetStatusChangedEvent {
  assetId: string;
  oldStatus: AssetStatus;
  newStatus: AssetStatus;
  roomId: string | null;
}

export interface LoanCreatedEvent {         // "loan summary, transit deadline, due at"
  loanId: string;
  loanNo: string;
  asset: AssetRef;
  student: Ref | null;
  destinationRoomId: string | null;
  transitDeadlineAt: string | null;
  dueAt: string;
}

export type RoomOccupancyChangedEvent = RoomOccupancyDto;

export interface AnomalyEvent {             // anomaly.raised and anomaly.resolved
  anomalyId: string;
  type: AnomalyType;
  status?: AnomalyStatus;
  assetId?: string;
  assetCode?: string;
  loanId?: string | null;
  roomCode?: string;
}

export interface WarningIssuedEvent {
  loanId: string;
  studentId?: string;
  studentName?: string;
  warningNo: number;
  penaltyTriggered: boolean;
}

export interface LoanOverdueEvent {         // "loan, student, section"
  loanId: string;
  assetCode?: string;
  studentName?: string;
  sectionCode?: string;
}

export interface StationHealthChangedEvent {
  stationId: string;
  stationCode: string;
  health: StationHealth;
}

/** Sent to staff when a flagged person is entered as an event borrower (BorrowerEndpoints). */
export interface BorrowerFlaggedEvent {
  name: string;
  idNo: string;
  loanNos: string[];
  flags: BorrowerFlagDto[];
}

// Not in PRD 6.4 yet: the backend has to broadcast this after POST /stations/{code}/scans.
export interface ScanRecordedEvent {
  scanId: string;
  stationId: string;
  stationCode: string;
  roomId: string | null;
  tagUid: string;
  result: RoomScanResult;
  assetId: string | null;
  assetCode: string | null;
  loanId: string | null;
  scannedAt: string;
}

// Hub method name → payload. The web client subscribes to every key.
export interface RealtimeEventMap {
  "asset.statusChanged": AssetStatusChangedEvent;
  "loan.created": LoanCreatedEvent;
  "loan.overdue": LoanOverdueEvent;
  "room.occupancyChanged": RoomOccupancyChangedEvent;
  "anomaly.raised": AnomalyEvent;
  "anomaly.resolved": AnomalyEvent;
  "warning.issued": WarningIssuedEvent;
  "station.healthChanged": StationHealthChangedEvent;
  "scan.recorded": ScanRecordedEvent;
  "borrower.flagged": BorrowerFlaggedEvent;
}
