import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { StudentDto } from "../../../@types/types";
import { useAllStudents, useAllUsers, useLiftFreezes, useResetTermWarnings, useViolations } from "../../../hooks/userHooks";
import { type PenaltyTarget } from "../../../components/PenaltyResolveDialog";
import { showToast } from "../../../components/AppToast";
import {
  frozenInstructorRows,
  otherLiabilityRows,
  owedByStudent,
  studentViolationRows,
  summarizeViolations,
  type StudentViolationFilter,
  type ViolationsTab,
} from "../../../lib/violations";
import { UserData, canResetTermWarnings, canResolvePenalties } from "../../../utils/usersData/userData";
import { VIOLATIONS_CONTENT as T } from "../../../constants/violationsContent";

export const php = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

export type PenaltyItem = {
  key: string;
  title: string;
  detail: string;
  active: boolean;
  loanId?: string | null;
  action?: { label: string; target: Omit<PenaltyTarget, "subject"> };
};

export const useViolationsViewModel = () => {
  const viewer = UserData();
  const canResolve = canResolvePenalties(viewer.role);
  const canReset = canResetTermWarnings(viewer.role);
  const navigate = useNavigate();
  const params = useSearch({ strict: false }) as { tab?: ViolationsTab; filter?: StudentViolationFilter };
  const tab: ViolationsTab = params.tab ?? "students";
  const filter: StudentViolationFilter = params.filter ?? "all";

  const studentsQuery = useQuery(useAllStudents());
  // GET /users is admin and tech staff only, and only the Instructors tab needs it; other roles skip it.
  const usersQuery = useQuery({ ...useAllUsers(), enabled: canResolve });
  // GET /violations (staff only): frozen instructors, what each student owes and event-loan liabilities.
  // GET /users has no freeze fields, so this is the only source for the Instructors tab.
  const violationsQuery = useQuery(useViolations(canResolve));
  const resetTerm = useResetTermWarnings();

  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [target, setTarget] = useState<PenaltyTarget | null>(null);
  const [profile, setProfile] = useState<StudentDto | null>(null);
  const [isResetOpen, setIsResetOpen] = useState(false);
  // Instructors tab: freezes ticked for a bulk lift.
  const liftFreezes = useLiftFreezes();
  const [checkedFreezes, setCheckedFreezes] = useState<ReadonlySet<string>>(() => new Set());
  const [isBulkLiftOpen, setIsBulkLiftOpen] = useState(false);

  const students = useMemo(() => studentsQuery.data ?? [], [studentsQuery.data]);
  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data]);
  const frozen = useMemo(() => violationsQuery.data?.instructors ?? [], [violationsQuery.data]);
  const owed = useMemo(() => owedByStudent(violationsQuery.data?.students), [violationsQuery.data]);
  const others = useMemo(() => violationsQuery.data?.otherLiabilities ?? [], [violationsQuery.data]);
  const summary = useMemo(() => summarizeViolations(students, frozen, owed, others), [students, frozen, owed, others]);
  const studentRows = useMemo(() => studentViolationRows(students, { filter, q: search, owed }), [students, filter, search, owed]);
  const instructorRows = useMemo(() => frozenInstructorRows(frozen, users, search), [frozen, users, search]);
  const liabilityRows = useMemo(() => otherLiabilityRows(others, search), [others, search]);

  // Only freezes still on screen count, so lifted or filtered-out ones drop out of the selection by themselves.
  const visibleFreezeIds = useMemo(() => instructorRows.flatMap((r) => r.freezes.map((f) => f.id)), [instructorRows]);
  const selectedFreezeIds = useMemo(() => visibleFreezeIds.filter((id) => checkedFreezes.has(id)), [visibleFreezeIds, checkedFreezes]);
  const selectedInstructorCount = useMemo(
    () => instructorRows.filter((r) => r.freezes.some((f) => checkedFreezes.has(f.id))).length,
    [instructorRows, checkedFreezes],
  );
  const setFreezesChecked = (ids: readonly string[], checked: boolean) =>
    setCheckedFreezes((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const clearCheckedFreezes = () => setCheckedFreezes(new Set());

  const onBulkLift = (reason: string) => {
    const count = selectedFreezeIds.length;
    liftFreezes.mutate(
      { ids: selectedFreezeIds, reason },
      {
        onSuccess: ({ lifted, failedIds }) => {
          setIsBulkLiftOpen(false);
          // Keep the ones that failed ticked so they can be retried.
          setCheckedFreezes(new Set(failedIds));
          if (failedIds.length === 0) showToast.success(T.bulkLift.success, T.bulkLift.successMessage(lifted));
          else showToast.error(T.bulkLift.partial, T.bulkLift.partialMessage(lifted, count));
        },
      },
    );
  };

  const setSearchParams = (next: { tab?: ViolationsTab; filter?: StudentViolationFilter }) => {
    const merged = { tab, filter, ...next };
    setExpandedId(null);
    // The search box remounts per tab (key={tab}), so its text is dropped with it.
    if (merged.tab !== tab) {
      setSearch("");
      clearCheckedFreezes();
    }
    navigate({
      to: "/home/violations",
      search: {
        ...(merged.tab !== "students" ? { tab: merged.tab } : {}),
        ...(merged.tab === "students" && merged.filter !== "all" ? { filter: merged.filter } : {}),
      },
      replace: true,
    });
  };

  const onReset = (reason: string) => {
    resetTerm.mutate(
      { reason },
      {
        onSuccess: () => {
          setIsResetOpen(false);
          showToast.success(T.resetTerm.success, T.resetTerm.successMessage);
        },
      },
    );
  };

  return {
    viewer,
    canResolve,
    canReset,
    navigate,
    params,
    tab,
    filter,
    studentsQuery,
    usersQuery,
    violationsQuery,
    resetTerm,
    search,
    setSearch,
    expandedId,
    setExpandedId,
    target,
    setTarget,
    profile,
    setProfile,
    isResetOpen,
    setIsResetOpen,
    students,
    users,
    summary,
    studentRows,
    instructorRows,
    liabilityRows,
    owed,
    liftFreezes,
    selectedFreezeIds,
    selectedInstructorCount,
    checkedFreezes,
    setFreezesChecked,
    clearCheckedFreezes,
    isBulkLiftOpen,
    setIsBulkLiftOpen,
    onBulkLift,
    setSearchParams,
    onReset,
  };
};

export type ViolationsViewModel = ReturnType<typeof useViolationsViewModel>;
