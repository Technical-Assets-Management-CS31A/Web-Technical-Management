import { Bell, BellOff, CheckCheck, ChevronRight, Loader2 } from "lucide-react";
import ErrorTable from "../../../components/ErrorTables";
import { FormattedDateTime } from "../../../components/FormattedDateTime";
import { formatEnum } from "../../../lib/utils";
import type { NotificationsViewModel } from "../model/notifications-view-model";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
] as const;

export default function NotificationsView({ query, visible, unreadCount, filter, setFilter, open, markAllRead, markingAll }: NotificationsViewModel) {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 sm:px-6 md:px-8 animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-600">Inbox</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Notifications</h1>
            <p className="mt-1 text-sm text-slate-500">
              Alerts sent to your account: late arrivals, overdue loans and flagged borrowers. {unreadCount > 0 && `${unreadCount} unread.`}
            </p>
          </div>
          <button
            type="button"
            onClick={markAllRead}
            disabled={unreadCount === 0 || markingAll}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            {markingAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
            Mark all read
          </button>
        </header>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              {FILTERS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                    filter === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">Latest 20</p>
          </div>

          {query.isPending ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading notifications" />
            </div>
          ) : query.isError ? (
            <ErrorTable error={query.error} onRetry={() => query.refetch()} />
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-8 py-20 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                <BellOff className="h-5 w-5 text-slate-400" />
              </span>
              <h3 className="text-sm font-semibold text-slate-900">{filter === "unread" ? "All caught up" : "No notifications yet"}</h3>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {visible.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className={`flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-slate-50 ${n.readAt ? "" : "bg-blue-50/40"}`}
                  >
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${n.readAt ? "bg-slate-100 text-slate-400" : "bg-blue-100 text-blue-600"}`}>
                      <Bell className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm ${n.readAt ? "font-medium text-slate-700" : "font-semibold text-slate-900"}`}>{n.title}</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">{formatEnum(n.type)}</span>
                      </span>
                      <span className="mt-0.5 block text-sm text-slate-600">{n.body}</span>
                      <span className="mt-1 block text-xs text-slate-400">{FormattedDateTime(n.createdAt)}</span>
                    </span>
                    {n.loanId && <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-slate-300" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
