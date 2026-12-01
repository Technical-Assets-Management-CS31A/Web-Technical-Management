import { ClipboardCheck, ClipboardList, FileDown, FileSpreadsheet, ListChecks, Loader2, PackagePlus, Play, ScanLine, ShieldCheck, Upload } from "lucide-react";
import ErrorTable from "../../../components/ErrorTables";
import Pagination from "../../../components/Pagination";
import PopUpModal from "../../../components/PopUpModal";
import { FormattedDateTime } from "../../../components/FormattedDateTime";
import { SlugStatus } from "../../../components/SlugStatus";
import { formatEnum } from "../../../lib/utils";
import {
  AUDIT_STATUS_FILTERS,
  AUDIT_STATUS_TONE,
  PAGE_SIZE,
  RESULT_TONE,
  type AuditsViewModel,
} from "../model/audits-view-model";
import { AddToRosterDialog, ImportAuditDialog, StartAuditDialog } from "./audit-dialogs";

const TABS = [
  { value: "audits", label: "Audits", icon: ClipboardCheck },
  { value: "rosters", label: "Room rosters", icon: ClipboardList },
] as const;

const btn = "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50";

export default function AuditsView(vm: AuditsViewModel) {
  const { canRun, canSignOff, tab, setTab, liveRooms, startOpen, setStartOpen, importOpen, setImportOpen, onAuditCreated, rosterRoom, addToRosterOpen, setAddToRosterOpen } = vm;
  const rosterRoomDto = liveRooms.find((r) => r.id === rosterRoom);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-8xl space-y-6 px-4 py-6 sm:px-6 md:px-8 animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-600">Inventory</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Audits</h1>
            <p className="mt-1 max-w-xl text-sm text-slate-500">
              Physical counts of each room against its roster. Scans are matched, misplaced or unknown; whatever is not scanned is missing.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {canSignOff && (
              <button type="button" onClick={() => setImportOpen(true)} className={`${btn} py-2.5`}>
                <Upload className="h-4 w-4" />
                Import checklist
              </button>
            )}
            {canRun && (
              <button
                type="button"
                onClick={() => setStartOpen({ roomId: tab === "rosters" ? rosterRoom : undefined })}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700"
              >
                <Play className="h-4 w-4" />
                Start audit
              </button>
            )}
          </div>
        </header>

        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          {TABS.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setTab(value)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-all ${
                tab === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {tab === "audits" ? <AuditsTab {...vm} /> : <RostersTab {...vm} />}
      </div>

      {startOpen && <StartAuditDialog rooms={liveRooms} initialRoomId={startOpen.roomId} onCreated={onAuditCreated} onClose={() => setStartOpen(null)} />}
      {importOpen && <ImportAuditDialog rooms={liveRooms} onCreated={onAuditCreated} onClose={() => setImportOpen(false)} />}
      {addToRosterOpen && rosterRoomDto && <AddToRosterDialog room={rosterRoomDto} onClose={() => setAddToRosterOpen(false)} />}
    </div>
  );
}

function AuditsTab(vm: AuditsViewModel) {
  const {
    canRun,
    canSignOff,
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
  } = vm;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      {/* ── List ── */}
      <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
        <div className="space-y-3 border-b border-slate-200 px-5 py-4">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {AUDIT_STATUS_FILTERS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => changeStatus(value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${status === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <select
            value={roomFilter}
            onChange={(e) => changeRoomFilter(e.target.value)}
            aria-label="Filter by room"
            className="h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700"
          >
            <option value="">All rooms</option>
            {liveRooms.map((r) => (
              <option key={r.id} value={r.id}>{r.code} — {r.name}</option>
            ))}
          </select>
        </div>

        <div className="max-h-[60vh] min-h-[45vh] overflow-y-auto">
          {listQuery.isPending ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading audits" />
            </div>
          ) : listQuery.isError ? (
            <ErrorTable error={listQuery.error} onRetry={() => listQuery.refetch()} />
          ) : audits.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-8 py-20 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                <ClipboardCheck className="h-5 w-5 text-slate-400" />
              </span>
              <h3 className="text-sm font-semibold text-slate-900">No audits</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">{canRun ? "Start one to count a room." : "Nothing matches."}</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {audits.map((a) => {
                const isSelected = a.id === selected?.id;
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(a.id)}
                      aria-current={isSelected}
                      className={`flex w-full items-center gap-3 px-5 py-3 text-left transition-colors ${isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"}`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">{roomLabel(a.roomId)}</span>
                        <span className="block truncate text-xs text-slate-500">
                          {FormattedDateTime(a.startedAt)} · {formatEnum(a.source)}
                        </span>
                      </span>
                      <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${AUDIT_STATUS_TONE[a.status]}`}>{formatEnum(a.status)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {listQuery.data && listQuery.data.totalPages > 1 && (
          <div className="border-t border-slate-200 px-3 py-2">
            <Pagination totalPages={listQuery.data.totalPages} currentPage={page} totalItems={listQuery.data.total} itemsPerPage={PAGE_SIZE} handlePageChange={setPage} />
          </div>
        )}
      </section>

      {/* ── Detail ── */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-3">
        {!audit ? (
          <div className="flex h-full min-h-[45vh] items-center justify-center px-8 text-center text-sm text-slate-500">Select an audit to see its results.</div>
        ) : (
          <>
            <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold text-slate-900">{roomLabel(audit.roomId)}</h2>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${AUDIT_STATUS_TONE[audit.status]}`}>{formatEnum(audit.status)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Started {FormattedDateTime(audit.startedAt)}
                  {audit.completedAt && ` · Completed ${FormattedDateTime(audit.completedAt)}`}
                  {audit.signedOffAt && ` · Signed off ${FormattedDateTime(audit.signedOffAt)}`}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {audit.status === "IN_PROGRESS" && canRun && (
                  <button type="button" onClick={() => setConfirmComplete(true)} className={btn}>
                    <ListChecks className="h-3.5 w-3.5" />
                    Complete
                  </button>
                )}
                {audit.status === "COMPLETED" && canSignOff && (
                  <button type="button" onClick={signOffAudit} disabled={signOff.isPending} className={btn}>
                    {signOff.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                    Sign off
                  </button>
                )}
                {audit.status !== "IN_PROGRESS" &&
                  (["pdf", "csv", "xlsx"] as const).map((format) => (
                    <button key={format} type="button" onClick={() => downloadReport(format)} disabled={report.isPending} className={btn}>
                      <FileDown className="h-3.5 w-3.5" />
                      {format.toUpperCase()}
                    </button>
                  ))}
              </div>
            </div>

            {audit.status !== "IN_PROGRESS" && (
              <div className="grid grid-cols-2 gap-3 border-b border-slate-200 px-5 py-4 sm:grid-cols-5">
                {[
                  { label: "Expected", value: audit.expectedCount },
                  { label: "Matched", value: audit.matchedCount },
                  { label: "Missing", value: audit.missingCount },
                  { label: "Misplaced", value: audit.misplacedCount },
                  { label: "Unknown", value: audit.unknownCount },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-lg bg-slate-50 px-4 py-3">
                    <p className="text-lg font-semibold tabular-nums text-slate-900">{stat.value ?? "—"}</p>
                    <p className="text-xs text-slate-500">{stat.label}</p>
                  </div>
                ))}
              </div>
            )}

            {audit.status === "IN_PROGRESS" && canRun && (
              <div className="border-b border-slate-200 px-5 py-4">
                <label htmlFor="audit-scan" className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  <ScanLine className="h-4 w-4 text-slate-400" />
                  Record scans
                </label>
                <textarea
                  id="audit-scan"
                  rows={3}
                  value={scanText}
                  onChange={(e) => setScanText(e.target.value)}
                  placeholder={"Scan QR labels with a USB reader, or paste values, one per line\ntams:asset:…"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <div className="mt-2 flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">The mobile app syncs its scans here too. Repeats are ignored.</p>
                  <button
                    type="button"
                    onClick={submitScans}
                    disabled={scan.isPending || !scanText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {scan.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ScanLine className="h-3.5 w-3.5" />}
                    Send scans
                  </button>
                </div>
              </div>
            )}

            <div className="px-5 py-4">
              {detailQuery.isPending ? (
                <div className="flex items-center justify-center py-12 text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading results" />
                </div>
              ) : detailQuery.isError ? (
                <ErrorTable error={detailQuery.error} onRetry={() => detailQuery.refetch()} />
              ) : grouped.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">No scans yet.</p>
              ) : (
                <div className="space-y-4">
                  {grouped.map((group) => (
                    <div key={group.result}>
                      <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                        {formatEnum(group.result)} · {group.items.length}
                      </h3>
                      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                        {group.items.map((item) => (
                          <li key={item.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-slate-900">{item.name ?? item.scannedValue}</span>
                              <span className="block truncate font-mono text-xs text-slate-500">{item.assetCode ?? "Not a known asset"}</span>
                            </span>
                            {item.result !== "MISSING" && <span className="hidden text-xs text-slate-400 sm:block">{FormattedDateTime(item.scannedAt)}</span>}
                            <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${RESULT_TONE[item.result]}`}>{formatEnum(item.result)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>

      {confirmComplete && (
        <PopUpModal
          title="Complete Audit"
          label="complete"
          noun="audit"
          onHandleCancelAction={() => setConfirmComplete(false)}
          onHandleConfirmAction={completeAudit}
          isLoading={complete.isPending}
        />
      )}
    </div>
  );
}

function RostersTab({ canSignOff, liveRooms, rosterRoom, setRosterRoomId, rosterQuery, downloadChecklist, checklist, setAddToRosterOpen }: AuditsViewModel) {
  const roster = rosterQuery.data;
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <select
          value={rosterRoom}
          onChange={(e) => setRosterRoomId(e.target.value)}
          aria-label="Room"
          className="h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 sm:w-72"
        >
          {liveRooms.map((r) => (
            <option key={r.id} value={r.id}>{r.code} — {r.name}</option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => downloadChecklist("csv")} disabled={!rosterRoom || checklist.isPending} className={btn}>
            <FileDown className="h-3.5 w-3.5" />
            Checklist CSV
          </button>
          <button type="button" onClick={() => downloadChecklist("xlsx")} disabled={!rosterRoom || checklist.isPending} className={btn}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Checklist XLSX
          </button>
          {canSignOff && (
            <button type="button" onClick={() => setAddToRosterOpen(true)} disabled={!rosterRoom} className={btn}>
              <PackagePlus className="h-3.5 w-3.5" />
              Add assets
            </button>
          )}
        </div>
      </div>

      <div className="max-h-[65vh] overflow-auto">
        {!rosterRoom ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">Add a room first.</p>
        ) : rosterQuery.isPending ? (
          <div className="flex items-center justify-center py-20 text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading roster" />
          </div>
        ) : rosterQuery.isError ? (
          <ErrorTable error={rosterQuery.error} onRetry={() => rosterQuery.refetch()} />
        ) : !roster || roster.items.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">No assets have this room as their home yet.</p>
        ) : (
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead>
              <tr className="sticky top-0 z-10 bg-slate-50">
                {["Asset", "Name", "Category", "Type", "Status", "Serial No."].map((h) => (
                  <th key={h} className="border-b border-slate-200 px-5 py-2.5 font-medium text-slate-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {roster.items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-5 py-2.5 font-mono text-xs font-medium text-slate-900">{item.assetCode}</td>
                  <td className="px-5 py-2.5 text-slate-700">{item.name}</td>
                  <td className="px-5 py-2.5 text-slate-600">{item.category}</td>
                  <td className="px-5 py-2.5 text-slate-600">{formatEnum(item.type)}</td>
                  <td className="px-5 py-2.5">
                    <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${SlugStatus(item.status)}`}>{formatEnum(item.status)}</span>
                  </td>
                  <td className="px-5 py-2.5 font-mono text-xs text-slate-500">{item.serialNo ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {roster && <p className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500">{roster.items.length} asset(s) on this roster.</p>}
    </section>
  );
}
