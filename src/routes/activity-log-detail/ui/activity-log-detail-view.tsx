import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowLeft, Clock, FileText, SearchX, User, type LucideIcon } from "lucide-react";
import type { AuditLogEntry } from "../../../@types/types";
import { changedKeys } from "../../../components/auditDiff";
import { formatEnum, formatRole } from "../../../lib/utils";
import { ACTIVITY_LOG_DETAIL_CONTENT as T } from "../../../constants/activityLogDetailContent";
import { ACTION_STYLES, getActionKind } from "../../activity-logs/model/activity-logs-view-model";
import { show, formatDate, formatTime, type ActivityLogDetailViewModel } from "../model/activity-log-detail-view-model";

export default function ActivityLogDetailView({ log, isLoading, isError }: ActivityLogDetailViewModel) {
  if (isLoading) return <LogDetailSkeleton />;
  if (isError || !log) return <LogNotFound />;
  return <LogDetailContent log={log} />;
}

function BackButton() {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();

  // Going back keeps the list's search and filter; a direct visit falls back to the list.
  return (
    <button
      type="button"
      onClick={() => (canGoBack ? router.history.back() : navigate({ to: "/home/activity-logs" }))}
      className="-ml-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
    >
      <ArrowLeft className="h-4 w-4" />
      {T.backToLogs}
    </button>
  );
}

function LogDetailContent({ log }: { log: AuditLogEntry }) {
  const kind = getActionKind(log.action);
  const changes = changedKeys(log);
  const reason = typeof log.after?.reason === "string" && log.after.reason.trim() ? log.after.reason : null;
  const when = `${formatDate(log.createdAt)}, ${formatTime(log.createdAt)}`;
  const actorRole = formatRole(log.actor.role) || T.actorKind[log.actor.kind];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 md:px-8 animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out">
        <BackButton />

        {/* Header: what happened, who did it, when */}
        <header>
          <p className="text-xs font-medium uppercase tracking-wider text-blue-600">
            {T.eyebrow} · <span className="font-mono normal-case">#{log.id}</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{formatEnum(log.action)}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {T.summary(log.actor.fullName, formatEnum(log.entityType) || T.none, when)}
          </p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-white px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
            <span className={`h-1.5 w-1.5 rounded-full ${ACTION_STYLES[kind]}`} />
            {T.kind[kind]}
          </span>
        </header>

        {/* Key facts */}
        <section className="grid gap-4 sm:grid-cols-3">
          <FactCard icon={User} label={T.facts.actor}>
            <p className="truncate font-semibold text-slate-900">{log.actor.fullName}</p>
            <p className="mt-0.5 text-sm text-slate-500">{actorRole}</p>
          </FactCard>
          <FactCard icon={Clock} label={T.facts.when}>
            <p className="font-semibold text-slate-900">{formatDate(log.createdAt)}</p>
            <p className="mt-0.5 text-sm text-slate-500">{formatTime(log.createdAt)}</p>
          </FactCard>
          <FactCard icon={FileText} label={T.facts.record}>
            <p className="font-semibold text-slate-900">{formatEnum(log.entityType) || T.none}</p>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-500" title={log.entityId}>
              {log.entityId || T.none}
            </p>
          </FactCard>
        </section>

        {/* Reason given for clear, lift, settle and similar actions */}
        {reason && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">{T.sections.reason}</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{reason}</p>
          </section>
        )}

        {/* Field changes */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-baseline justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h2 className="text-sm font-semibold text-slate-900">{T.sections.changes}</h2>
            {changes.length > 0 && <span className="text-xs text-slate-500">{T.changeCount(changes.length)}</span>}
          </div>
          {changes.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    {T.changeHeaders.map((col) => (
                      <th key={col} className="border-b border-slate-200 px-5 py-2.5 text-xs font-medium text-slate-500">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {changes.map((key) => (
                    <tr key={key} className="align-top">
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-700">{formatEnum(key)}</td>
                      <td className="break-all px-5 py-3 text-slate-500 line-through decoration-slate-300">{show(log.before?.[key])}</td>
                      <td className="break-all px-5 py-3 text-slate-900">{show(log.after?.[key])}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-5 py-4 text-sm text-slate-500">{T.noChanges}</p>
          )}
        </section>

        {/* Technical details */}
        <section className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">{T.sections.details}</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Detail label={T.details.logId} value={log.id} />
            <Detail label={T.details.recordId} value={log.entityId} />
            <Detail label={T.details.actorId} value={log.actor.id} />
            <Detail label={T.details.ipAddress} value={log.ipAddress} />
          </dl>
        </section>
      </div>
    </div>
  );
}

function FactCard({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon className="h-4 w-4 text-slate-400" />
        {label}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-all font-mono text-xs text-slate-800">{value || T.none}</dd>
    </div>
  );
}

function LogNotFound() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 md:px-8">
        <BackButton />
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
            <SearchX className="h-5 w-5 text-slate-400" />
          </span>
          <p className="text-sm font-semibold text-slate-900">{T.notFound.title}</p>
          <p className="mt-1 text-sm text-slate-500">{T.notFound.description}</p>
        </div>
      </div>
    </div>
  );
}

function LogDetailSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50" aria-busy="true" aria-label={T.loading}>
      <div className="mx-auto max-w-4xl animate-pulse space-y-6 px-4 py-6 sm:px-6 md:px-8">
        <div className="h-5 w-40 rounded bg-slate-200" />
        <div className="space-y-2">
          <div className="h-3 w-32 rounded bg-slate-200" />
          <div className="h-7 w-64 rounded bg-slate-200" />
          <div className="h-4 w-80 max-w-full rounded bg-slate-200" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-32 rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
