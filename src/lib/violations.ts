import type {
  FrozenInstructorDto,
  OtherLiabilityDto,
  StudentDto,
  StudentStanding,
  UserDto,
  ViolationFreezeDto,
  ViolationStudentDto,
} from "../@types/types";
import { fullName } from "./utils";

// Pure helpers for the violations screen (PRD FR-6.8, US-10). Kept out of the component so they can be unit tested.

export type ViolationsTab = "students" | "instructors" | "liabilities";
export type StudentViolationFilter = "all" | "warnings" | "marks" | "holds" | "liabilities";

export const VIOLATION_TABS: ViolationsTab[] = ["students", "instructors", "liabilities"];
export const STUDENT_VIOLATION_FILTERS: StudentViolationFilter[] = ["all", "warnings", "marks", "holds", "liabilities"];

/** Outstanding liabilities per student id, in pesos (GET /violations students[].outstandingLiabilities). */
export type OwedByStudent = ReadonlyMap<string, number>;
const NOTHING_OWED: OwedByStudent = new Map();

export const owedByStudent = (rows: readonly ViolationStudentDto[] | undefined): OwedByStudent =>
  new Map((rows ?? []).filter((r) => r.outstandingLiabilities > 0).map((r) => [r.id, r.outstandingLiabilities]));

/** Active freezes per instructor user id. GET /users carries no freeze fields, so every screen asks GET /violations. */
export const freezesByInstructor = (rows: readonly FrozenInstructorDto[] | undefined): ReadonlyMap<string, ViolationFreezeDto[]> =>
  new Map((rows ?? []).filter((r) => r.freezes.length > 0).map((r) => [r.id, r.freezes]));

export const isViolationsTab = (value: unknown): value is ViolationsTab => (VIOLATION_TABS as unknown[]).includes(value);
export const isStudentViolationFilter = (value: unknown): value is StudentViolationFilter =>
  (STUDENT_VIOLATION_FILTERS as unknown[]).includes(value);

/** A student belongs on the screen while anything is still active against them. */
export const hasActiveViolation = (student: StudentDto, owed: OwedByStudent = NOTHING_OWED) =>
  student.activeWarningCount > 0 ||
  student.activeMarkCount > 0 ||
  student.hasActiveHold ||
  student.standing !== "GOOD" ||
  (owed.get(student.id) ?? 0) > 0;

export const matchesStudentFilter = (student: StudentDto, filter: StudentViolationFilter, owed: OwedByStudent = NOTHING_OWED) => {
  if (filter === "warnings") return student.activeWarningCount > 0;
  if (filter === "marks") return student.activeMarkCount > 0;
  if (filter === "holds") return student.hasActiveHold;
  if (filter === "liabilities") return (owed.get(student.id) ?? 0) > 0;
  return hasActiveViolation(student, owed);
};

const includesTerm = (values: (string | null | undefined)[], term: string) => {
  const q = term.trim().toLowerCase();
  if (!q) return true;
  return values.some((value) => value?.toLowerCase().includes(q));
};

export const matchesStudentSearch = (student: StudentDto, term: string) =>
  includesTerm([student.studentNo, fullName(student), student.section?.code], term);

const STANDING_RANK: Record<StudentStanding, number> = { BLOCKED: 2, WARNED: 1, GOOD: 0 };

/**
 * Students with something active, worst first: blocked, then held, then by mark and warning counts.
 * Archived students are left out; their penalties no longer stop anyone borrowing.
 */
export const studentViolationRows = (
  students: readonly StudentDto[],
  { filter, q, owed = NOTHING_OWED }: { filter: StudentViolationFilter; q: string; owed?: OwedByStudent },
): StudentDto[] =>
  students
    .filter((s) => !s.deletedAt && matchesStudentFilter(s, filter, owed) && matchesStudentSearch(s, q))
    .sort(
      (a, b) =>
        (STANDING_RANK[b.standing] ?? 0) - (STANDING_RANK[a.standing] ?? 0) ||
        Number(b.hasActiveHold) - Number(a.hasActiveHold) ||
        b.activeMarkCount - a.activeMarkCount ||
        b.activeWarningCount - a.activeWarningCount ||
        (owed.get(b.id) ?? 0) - (owed.get(a.id) ?? 0) ||
        fullName(a).localeCompare(fullName(b)),
    );

const time = (iso: string | null | undefined) => {
  const t = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(t) ? t : 0;
};

/** A frozen instructor from GET /violations, with their account (employee no., email) when /users has it. */
export type FrozenInstructorRow = FrozenInstructorDto & { user: UserDto | null; since: string | null };

/** Oldest active freeze: how long the instructor has been unable to approve. */
const frozenSince = (row: FrozenInstructorDto) =>
  row.freezes.reduce<string | null>((min, f) => (min === null || time(f.frozenAt) < time(min) ? f.frozenAt : min), null);

const latestFreeze = (row: FrozenInstructorDto) => Math.max(0, ...row.freezes.map((f) => time(f.frozenAt)));

/** Frozen instructors, newest first: the instructor with the latest freeze is at the top, and so is their latest freeze. Freezes come only from GET /violations; GET /users has no freeze fields. */
export const frozenInstructorRows = (
  instructors: readonly FrozenInstructorDto[],
  users: readonly UserDto[],
  q: string,
): FrozenInstructorRow[] => {
  const byId = new Map(users.map((u) => [u.id, u]));
  return instructors
    .filter((i) => i.freezes.length > 0)
    .map((i) => ({
      ...i,
      freezes: [...i.freezes].sort((a, b) => time(b.frozenAt) - time(a.frozenAt)),
      user: byId.get(i.id) ?? null,
      since: frozenSince(i),
    }))
    .filter((r) => includesTerm([r.fullName, r.user?.employeeNo, r.user?.email, ...r.freezes.map((f) => f.loanNo)], q))
    .sort((a, b) => latestFreeze(b) - latestFreeze(a) || a.fullName.localeCompare(b.fullName));
};

/** Event-loan liabilities (owed by a coordinator or an outside borrower), newest loan first. Loan numbers are sequential. */
export const otherLiabilityRows = (rows: readonly OtherLiabilityDto[], q: string): OtherLiabilityDto[] =>
  rows
    .filter((r) => includesTerm([r.loanNo, r.liableName, r.borrowerIdNo], q))
    .sort((a, b) => b.loanNo.localeCompare(a.loanNo, undefined, { numeric: true }));

export type ViolationSummary = {
  students: number;
  warnings: number;
  marks: number;
  holds: number;
  blocked: number;
  frozen: number;
  /** Students with at least one active warning: the ones a term reset touches. */
  warnedStudents: number;
  /** Pesos owed by the students on screen. */
  owedTotal: number;
  /** Event-loan liabilities not tied to a student. */
  otherLiabilities: number;
  otherOwedTotal: number;
  byFilter: Record<StudentViolationFilter, number>;
};

export const summarizeViolations = (
  students: readonly StudentDto[],
  instructors: readonly FrozenInstructorDto[],
  owed: OwedByStudent = NOTHING_OWED,
  others: readonly OtherLiabilityDto[] = [],
): ViolationSummary => {
  const live = students.filter((s) => !s.deletedAt);
  const summary: ViolationSummary = {
    students: 0,
    warnings: 0,
    marks: 0,
    holds: 0,
    blocked: 0,
    frozen: instructors.filter((i) => i.freezes.length > 0).length,
    warnedStudents: 0,
    owedTotal: 0,
    otherLiabilities: others.length,
    otherOwedTotal: others.reduce((sum, o) => sum + o.amount, 0),
    byFilter: { all: 0, warnings: 0, marks: 0, holds: 0, liabilities: 0 },
  };
  for (const s of live) {
    summary.warnings += s.activeWarningCount;
    summary.marks += s.activeMarkCount;
    if (s.hasActiveHold) summary.holds += 1;
    if (s.standing === "BLOCKED") summary.blocked += 1;
    if (s.activeWarningCount > 0) summary.warnedStudents += 1;
    summary.owedTotal += owed.get(s.id) ?? 0;
    for (const filter of STUDENT_VIOLATION_FILTERS) if (matchesStudentFilter(s, filter, owed)) summary.byFilter[filter] += 1;
  }
  summary.students = summary.byFilter.all;
  return summary;
};
