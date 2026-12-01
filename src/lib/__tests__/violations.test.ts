import { describe, expect, it } from "vitest";
import type { FrozenInstructorDto, OtherLiabilityDto, StudentDto, UserDto, ViolationStudentDto } from "../../@types/types";
import {
  freezesByInstructor,
  frozenInstructorRows,
  otherLiabilityRows,
  owedByStudent,
  hasActiveViolation,
  isStudentViolationFilter,
  isViolationsTab,
  matchesStudentFilter,
  studentViolationRows,
  summarizeViolations,
} from "../violations";

const student = (overrides: Partial<StudentDto> = {}): StudentDto => ({
  id: "s1",
  studentNo: "2024-0001",
  firstName: "Ana",
  lastName: "Reyes",
  section: { id: "sec1", code: "BSCS-2A", program: "BSCS", yearLevel: 2, schoolYear: "2026-2027" },
  standing: "GOOD",
  activeWarningCount: 0,
  activeMarkCount: 0,
  hasActiveHold: false,
  enrolledFingerCount: 1,
  status: "ACTIVE",
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
  deletedAt: null,
  ...overrides,
});

const instructor = (overrides: Partial<UserDto> = {}): UserDto => ({
  id: "u1",
  employeeNo: "EMP-001",
  firstName: "Ben",
  lastName: "Cruz",
  email: "ben@example.edu",
  role: "INSTRUCTOR",
  isEventCoordinator: false,
  defaultRoomId: null,
  status: "ACTIVE",
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-01T00:00:00.000Z",
  deletedAt: null,
  ...overrides,
});

describe("hasActiveViolation", () => {
  it("is false for a clean student and true once anything is active", () => {
    expect(hasActiveViolation(student())).toBe(false);
    expect(hasActiveViolation(student({ activeWarningCount: 1 }))).toBe(true);
    expect(hasActiveViolation(student({ activeMarkCount: 1 }))).toBe(true);
    expect(hasActiveViolation(student({ hasActiveHold: true }))).toBe(true);
    expect(hasActiveViolation(student({ standing: "WARNED" }))).toBe(true);
  });
});

describe("matchesStudentFilter", () => {
  const held = student({ hasActiveHold: true });
  it("narrows by kind", () => {
    expect(matchesStudentFilter(held, "holds")).toBe(true);
    expect(matchesStudentFilter(held, "marks")).toBe(false);
    expect(matchesStudentFilter(held, "warnings")).toBe(false);
    expect(matchesStudentFilter(held, "all")).toBe(true);
  });
});

describe("studentViolationRows", () => {
  const rows = [
    student({ id: "warned-only", firstName: "Zed", activeWarningCount: 2 }),
    student({ id: "clean" }),
    student({ id: "blocked", standing: "BLOCKED", activeMarkCount: 2 }),
    student({ id: "held", standing: "WARNED", activeMarkCount: 1, hasActiveHold: true }),
    student({ id: "marked", standing: "WARNED", activeMarkCount: 1 }),
    student({ id: "archived", activeWarningCount: 3, deletedAt: "2026-10-01T00:00:00.000Z" }),
  ];

  it("lists worst first and leaves out clean and archived students", () => {
    expect(studentViolationRows(rows, { filter: "all", q: "" }).map((s) => s.id)).toEqual(["blocked", "held", "marked", "warned-only"]);
  });

  it("applies the filter and search", () => {
    expect(studentViolationRows(rows, { filter: "warnings", q: "" }).map((s) => s.id)).toEqual(["warned-only"]);
    expect(studentViolationRows(rows, { filter: "all", q: "zed" }).map((s) => s.id)).toEqual(["warned-only"]);
    expect(studentViolationRows(rows, { filter: "all", q: "bscs-2a" })).toHaveLength(4);
  });
});

const frozen = (id: string, fullName: string, ...frozenAt: string[]): FrozenInstructorDto => ({
  id,
  fullName,
  freezes: frozenAt.map((at, n) => ({ id: `${id}-f${n}`, reason: "OVERDUE", frozenAt: at, loanId: `${id}-l${n}`, loanNo: `L-2026-${id}${n}` })),
});

describe("frozenInstructorRows", () => {
  it("lists instructors from GET /violations, latest freeze first, joined to their account", () => {
    const instructors = [
      frozen("new", "Ina Instructor", "2026-11-27T12:00:00Z"),
      frozen("u1", "Ian Instructor", "2026-11-27T10:00:00Z", "2026-11-24T03:00:00Z"),
      frozen("none", "Nobody", ),
    ];
    const rows = frozenInstructorRows(instructors, [instructor()], "");
    expect(rows.map((r) => r.id)).toEqual(["new", "u1"]);
    expect(rows[1]).toMatchObject({ since: "2026-11-24T03:00:00Z", user: { employeeNo: "EMP-001" } });
    expect(rows[1].freezes.map((f) => f.frozenAt)).toEqual(["2026-11-27T10:00:00Z", "2026-11-24T03:00:00Z"]);
    expect(rows[0].user).toBeNull();
  });

  it("searches name, employee no., email and loan no.", () => {
    const instructors = [frozen("u1", "Ian Instructor", "2026-11-27T10:00:00Z"), frozen("u2", "Ina Instructor", "2026-11-27T10:00:00Z")];
    const users = [instructor()];
    expect(frozenInstructorRows(instructors, users, "emp-001").map((r) => r.id)).toEqual(["u1"]);
    expect(frozenInstructorRows(instructors, users, "ina")).toHaveLength(1);
    expect(frozenInstructorRows(instructors, users, "l-2026-u20")).toHaveLength(1);
    expect(frozenInstructorRows(instructors, users, "nobody")).toHaveLength(0);
  });
});

describe("summarizeViolations", () => {
  it("adds up counts for live students and frozen instructors", () => {
    const summary = summarizeViolations(
      [
        student({ id: "a", activeWarningCount: 2 }),
        student({ id: "b", standing: "BLOCKED", activeMarkCount: 2, activeWarningCount: 1, hasActiveHold: true }),
        student({ id: "c" }),
        student({ id: "d", activeWarningCount: 5, deletedAt: "2026-10-01T00:00:00.000Z" }),
      ],
      [frozen("u1", "Ian Instructor", "2026-11-27T10:00:00Z"), frozen("u2", "Ina Instructor")],
    );
    expect(summary).toMatchObject({ students: 2, warnings: 3, marks: 2, holds: 1, blocked: 1, frozen: 1, warnedStudents: 2 });
    expect(summary.byFilter).toEqual({ all: 2, warnings: 2, marks: 1, holds: 1, liabilities: 0 });
  });
});

describe("search param guards", () => {
  it("accepts only known values", () => {
    expect(isViolationsTab("instructors")).toBe(true);
    expect(isViolationsTab("loans")).toBe(false);
    expect(isStudentViolationFilter("holds")).toBe(true);
    expect(isStudentViolationFilter("freezes")).toBe(false);
  });
});

describe("liabilities from GET /violations", () => {
  const owing = (id: string, outstandingLiabilities: number): ViolationStudentDto => ({
    id, studentNo: id, fullName: id, sectionCode: "BSCS-3A", standing: "GOOD",
    activeWarningCount: 0, activeMarkCount: 0, hasActiveHold: false, outstandingLiabilities,
  });

  it("lists a student who only owes money, under All and Owes", () => {
    const owed = owedByStudent([owing("a", 1200), owing("c", 0)]);
    const rows = [student({ id: "a" }), student({ id: "c" })];
    expect(studentViolationRows(rows, { filter: "all", q: "" }).map((s) => s.id)).toEqual([]);
    expect(studentViolationRows(rows, { filter: "all", q: "", owed }).map((s) => s.id)).toEqual(["a"]);
    expect(studentViolationRows(rows, { filter: "liabilities", q: "", owed }).map((s) => s.id)).toEqual(["a"]);
  });

  it("totals student and event-loan liabilities", () => {
    const others: OtherLiabilityDto[] = [
      { id: "o1", loanId: "l1", loanNo: "L-2026-000029", amount: 9500, reason: "MISSING", liableUserId: "u1", liableName: "Iris Instructor", borrowerIdNo: "2022-0871" },
    ];
    const summary = summarizeViolations([student({ id: "a" })], [], owedByStudent([owing("a", 40000)]), others);
    expect(summary).toMatchObject({ students: 1, owedTotal: 40000, otherLiabilities: 1, otherOwedTotal: 9500 });
    expect(summary.byFilter.liabilities).toBe(1);
    expect(otherLiabilityRows(others, "2022-0871")).toHaveLength(1);
    expect(otherLiabilityRows(others, "iris")).toHaveLength(1);
    expect(otherLiabilityRows(others, "nobody")).toHaveLength(0);
  });

  it("maps every active freeze to its instructor", () => {
    const map = freezesByInstructor([frozen("u1", "Ian Instructor", "2026-11-27T10:00:00Z", "2026-11-24T03:00:00Z"), frozen("u2", "Nobody")]);
    expect(map.get("u1")).toHaveLength(2);
    expect(map.has("u2")).toBe(false);
  });
});
