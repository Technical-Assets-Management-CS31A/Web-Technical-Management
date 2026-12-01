import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AuditResult, AuditStatus } from "../../../@types/types";
import {
  useAuditPage,
  useAuditReport,
  useCompleteAudit,
  useGetAudit,
  useRoomChecklist,
  useRoomRoster,
  useScanAuditBatch,
  useSignOffAudit,
} from "../../../hooks/auditHooks";
import { useAllRooms } from "../../../hooks/assetHooks";
import type { AuditFileFormat } from "../../../api/audit_api";
import { saveBlob } from "../../../lib/download";
import { showToast } from "../../../components/AppToast";
import { getErrorMessage } from "../../../components/form/FormKit";
import { UserData, canRunAudits, canSignOffAudits } from "../../../utils/usersData/userData";

export type AuditsTab = "audits" | "rosters";
export type AuditStatusFilter = "all" | AuditStatus;

export const AUDIT_STATUS_FILTERS: { value: AuditStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "SIGNED_OFF", label: "Signed off" },
];

export const AUDIT_STATUS_TONE: Record<AuditStatus, string> = {
  IN_PROGRESS: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-amber-50 text-amber-700",
  SIGNED_OFF: "bg-emerald-50 text-emerald-700",
};

export const RESULT_TONE: Record<AuditResult, string> = {
  MATCHED: "bg-emerald-50 text-emerald-700",
  MISSING: "bg-rose-50 text-rose-700",
  MISPLACED: "bg-amber-50 text-amber-700",
  UNKNOWN: "bg-slate-100 text-slate-600",
};

export const RESULT_ORDER: AuditResult[] = ["MISSING", "MISPLACED", "UNKNOWN", "MATCHED"];

export const PAGE_SIZE = 25;

export const useAuditsViewModel = () => {
  const viewer = UserData();
  const canRun = canRunAudits(viewer.role);
  const canSignOff = canSignOffAudits(viewer.role);

  const [tab, setTab] = useState<AuditsTab>("audits");
  const [status, setStatus] = useState<AuditStatusFilter>("all");
  const [roomFilter, setRoomFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState("");
  const [startOpen, setStartOpen] = useState<{ roomId?: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [rosterRoomId, setRosterRoomId] = useState("");
  const [addToRosterOpen, setAddToRosterOpen] = useState(false);
  const [scanText, setScanText] = useState("");
  const [confirmComplete, setConfirmComplete] = useState(false);

  const { data: rooms = [] } = useQuery(useAllRooms());
  const liveRooms = useMemo(
    () => rooms.filter((r) => !r.deletedAt).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
    [rooms],
  );
  const roomById = useMemo(() => new Map(rooms.map((r) => [r.id, r])), [rooms]);
  const roomLabel = (id: string) => {
    const r = roomById.get(id);
    return r ? `${r.code} — ${r.name}` : "Unknown room";
  };

  // ── Audits list and detail ──
  const listQuery = useQuery(
    useAuditPage({ page, pageSize: PAGE_SIZE, status: status === "all" ? undefined : status, roomId: roomFilter || undefined }),
  );
  const audits = useMemo(() => listQuery.data?.items ?? [], [listQuery.data]);
  const selected = audits.find((a) => a.id === selectedId) ?? audits[0];
  const detailQuery = useQuery(useGetAudit(selected?.id ?? ""));
  const detail = detailQuery.data;
  // The detail is fresher than the list row (scans and completion update it first).
  const audit = detail?.audit ?? selected;

  const grouped = useMemo(() => {
    const items = detail?.items ?? [];
    return RESULT_ORDER.map((result) => ({ result, items: items.filter((i) => i.result === result) })).filter((g) => g.items.length);
  }, [detail]);

  const scan = useScanAuditBatch();
  const complete = useCompleteAudit();
  const signOff = useSignOffAudit();
  const report = useAuditReport();

  /** Each non-empty line is one scan (a USB QR reader types the value and Enter). */
  const submitScans = () => {
    if (!audit) return;
    const values = scanText.split(/\r?\n/).map((v) => v.trim()).filter(Boolean);
    if (values.length === 0) return;
    scan.mutate(
      { id: audit.id, values },
      {
        onSuccess: (res) => {
          setScanText("");
          const counts = res.results.reduce<Record<string, number>>((acc, r) => ({ ...acc, [r.result]: (acc[r.result] ?? 0) + 1 }), {});
          const summary = Object.entries(counts).map(([k, n]) => `${n} ${k.toLowerCase()}`).join(", ");
          showToast.success("Scans Recorded", `${res.accepted} accepted${res.duplicates ? `, ${res.duplicates} duplicate` : ""}${summary ? ` · ${summary}` : ""}`);
        },
        onError: (err) => showToast.error("Scans Not Recorded", getErrorMessage(err, "Failed to send the scans.")),
      },
    );
  };

  const completeAudit = () => {
    if (!audit) return;
    complete.mutate(audit.id, {
      onSuccess: (res) => showToast.success("Audit Completed", `${res.audit.missingCount ?? 0} missing, ${res.audit.misplacedCount ?? 0} misplaced`),
      onError: (err) => showToast.error("Not Completed", getErrorMessage(err, "Failed to complete the audit.")),
      onSettled: () => setConfirmComplete(false),
    });
  };

  const signOffAudit = () => {
    if (!audit) return;
    signOff.mutate(audit.id, {
      onSuccess: () => showToast.success("Audit Signed Off", roomLabel(audit.roomId)),
      onError: (err) => showToast.error("Not Signed Off", getErrorMessage(err, "Failed to sign off the audit.")),
    });
  };

  const downloadReport = (format: AuditFileFormat) => {
    if (!audit) return;
    report.mutate(
      { id: audit.id, format },
      {
        onSuccess: ({ blob, fileName }) => saveBlob(blob, fileName),
        onError: (err) => showToast.error("Report Not Downloaded", getErrorMessage(err, "Failed to build the report.")),
      },
    );
  };

  // ── Room rosters ──
  const rosterRoom = rosterRoomId || liveRooms[0]?.id || "";
  const rosterQuery = useQuery(useRoomRoster(tab === "rosters" ? rosterRoom : ""));
  const checklist = useRoomChecklist();
  const downloadChecklist = (format: "csv" | "xlsx") =>
    checklist.mutate(
      { roomId: rosterRoom, format },
      {
        onSuccess: ({ blob, fileName }) => saveBlob(blob, fileName),
        onError: (err) => showToast.error("Checklist Not Downloaded", getErrorMessage(err, "Failed to export the checklist.")),
      },
    );

  const changeStatus = (s: AuditStatusFilter) => {
    setStatus(s);
    setPage(1);
  };
  const changeRoomFilter = (id: string) => {
    setRoomFilter(id);
    setPage(1);
  };

  return {
    canRun,
    canSignOff,
    tab,
    setTab,
    status,
    changeStatus,
    roomFilter,
    changeRoomFilter,
    page,
    setPage,
    liveRooms,
    roomLabel,
    listQuery,
    audits,
    selected,
    setSelectedId,
    detailQuery,
    detail,
    audit,
    grouped,
    scanText,
    setScanText,
    submitScans,
    scan,
    confirmComplete,
    setConfirmComplete,
    completeAudit,
    complete,
    signOffAudit,
    signOff,
    downloadReport,
    report,
    startOpen,
    setStartOpen,
    importOpen,
    setImportOpen,
    rosterRoom,
    setRosterRoomId,
    rosterQuery,
    downloadChecklist,
    checklist,
    addToRosterOpen,
    setAddToRosterOpen,
    onAuditCreated: (id: string) => {
      setTab("audits");
      setStatus("all");
      setRoomFilter("");
      setPage(1);
      setSelectedId(id);
    },
  };
};

export type AuditsViewModel = ReturnType<typeof useAuditsViewModel>;
