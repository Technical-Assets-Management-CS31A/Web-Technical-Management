import { CalendarClock, CalendarX2, ChevronRight, IdCard, Loader2, MapPin, Pencil, Plus, ScanLine, Square, Undo2, UserRound } from "lucide-react";
import SearchBar from "../../../components/SearchBar";
import ErrorTable from "../../../components/ErrorTables";
import Pagination from "../../../components/Pagination";
import PopUpModal from "../../../components/PopUpModal";
import EventFormDialog from "../../../components/EventFormDialog";
import BorrowerDialog from "../../../components/BorrowerDialog";
import EventKioskDialog from "../../../components/EventKioskDialog";
import { FormattedDateTime } from "../../../components/FormattedDateTime";
import { SlugStatus } from "../../../components/SlugStatus";
import { formatEnum } from "../../../lib/utils";
import { borrowerName } from "../../../lib/loanFilters";
import { EVENT_STATUS_FILTERS, EVENT_STATUS_TONE, PAGE_SIZE, type EventsViewModel } from "../model/events-view-model";

export default function EventsView(vm: EventsViewModel) {
  const {
    canManage,
    canStartKiosk,
    kioskFor,
    setKioskFor,
    status,
    changeStatus,
    changeSearch,
    page,
    setPage,
    listQuery,
    events,
    selected,
    setSelectedId,
    detailQuery,
    detail,
    openLoans,
    roomLabel,
    dialog,
    setDialog,
    eventToClose,
    setEventToClose,
    confirmClose,
    closeEvent,
    borrowerFor,
    setBorrowerFor,
    setBorrower,
    openLoan,
  } = vm;

  const finished = selected && (selected.status === "CLOSED" || selected.status === "CANCELLED");

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-8xl space-y-6 px-4 py-6 sm:px-6 md:px-8 animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-600">Operations</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Events</h1>
            <p className="mt-1 max-w-xl text-sm text-slate-500">
              School events that borrow items in a batch. The coordinator checks them out at the kiosk with their card and is answerable until they come back.
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setDialog({})}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-blue-600/20 transition-all hover:bg-blue-700 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              New event
            </button>
          )}
        </header>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* ── List ── */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
            <div className="space-y-3 border-b border-slate-200 px-5 py-4">
              <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
                {EVENT_STATUS_FILTERS.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => changeStatus(value)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                      status === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <SearchBar onChangeValue={changeSearch} name="Search events" placeholder="Search title or venue" />
            </div>

            <div className="max-h-[60vh] min-h-[45vh] overflow-y-auto">
              {listQuery.isPending ? (
                <div className="flex items-center justify-center py-20 text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading events" />
                </div>
              ) : listQuery.isError ? (
                <ErrorTable error={listQuery.error} onRetry={() => listQuery.refetch()} />
              ) : events.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-8 py-20 text-center">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                    <CalendarX2 className="h-5 w-5 text-slate-400" />
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900">No events</h3>
                  <p className="mt-1 max-w-sm text-sm text-slate-500">{canManage ? "Create one to lend items in a batch." : "Nothing matches."}</p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {events.map((event) => {
                    const isSelected = event.id === selected?.id;
                    return (
                      <li key={event.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(event.id)}
                          aria-current={isSelected}
                          className={`flex w-full items-center gap-3 px-5 py-3 text-left transition-colors ${isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"}`}
                        >
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isSelected ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-500"}`}>
                            <CalendarClock className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-slate-900">{event.title}</span>
                            <span className="block truncate text-xs text-slate-500">
                              {FormattedDateTime(event.startsAt)} · {event.venueText}
                            </span>
                          </span>
                          <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${EVENT_STATUS_TONE[event.status]}`}>
                            {formatEnum(event.status)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {listQuery.data && listQuery.data.totalPages > 1 && (
              <div className="border-t border-slate-200 px-3 py-2">
                <Pagination
                  totalPages={listQuery.data.totalPages}
                  currentPage={page}
                  totalItems={listQuery.data.total}
                  itemsPerPage={PAGE_SIZE}
                  handlePageChange={setPage}
                />
              </div>
            )}
          </section>

          {/* ── Detail ── */}
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-3">
            {!selected ? (
              <div className="flex h-full min-h-[45vh] items-center justify-center px-8 text-center text-sm text-slate-500">
                Select an event to see its loans.
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-semibold text-slate-900">{selected.title}</h2>
                      <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${EVENT_STATUS_TONE[selected.status]}`}>{formatEnum(selected.status)}</span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {selected.venueText}
                      {roomLabel(selected.venueRoomId) && <span className="text-slate-400">· {roomLabel(selected.venueRoomId)}</span>}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600">
                      <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                      {FormattedDateTime(selected.startsAt)} – {FormattedDateTime(selected.endsAt)}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600">
                      <UserRound className="h-3.5 w-3.5 text-slate-400" />
                      {selected.coordinator.fullName ?? "Coordinator"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {canStartKiosk && !finished && new Date(selected.endsAt) > new Date() && (
                      <button
                        type="button"
                        onClick={() => setKioskFor({ event: selected, kind: "EVENT_BATCH" })}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                      >
                        <ScanLine className="h-3.5 w-3.5" />
                        Start borrowing
                      </button>
                    )}
                    {canStartKiosk && openLoans.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setKioskFor({ event: selected, kind: "EVENT_RETURN" })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        Start return
                      </button>
                    )}
                  {canManage && !finished && (
                    <>
                      <button
                        type="button"
                        onClick={() => setDialog({ event: selected })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      {openLoans.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setBorrowerFor(selected)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <IdCard className="h-3.5 w-3.5" />
                          Set borrower
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEventToClose(selected)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <Square className="h-3.5 w-3.5" />
                        Close event
                      </button>
                    </>
                  )}
                  </div>
                </div>

                {detailQuery.isPending ? (
                  <div className="flex items-center justify-center py-16 text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin" aria-label="Loading event" />
                  </div>
                ) : detailQuery.isError ? (
                  <ErrorTable error={detailQuery.error} onRetry={() => detailQuery.refetch()} />
                ) : detail ? (
                  <>
                    <div className="grid grid-cols-2 gap-3 border-b border-slate-200 px-5 py-4 sm:grid-cols-4">
                      {[
                        { label: "Loans", value: detail.loanCounts.total },
                        { label: "Still out", value: detail.loanCounts.open },
                        { label: "Returned", value: detail.loanCounts.returned },
                        { label: "Voided", value: detail.loanCounts.cancelled },
                      ].map((stat) => (
                        <div key={stat.label} className="rounded-lg bg-slate-50 px-4 py-3">
                          <p className="text-lg font-semibold tabular-nums text-slate-900">{stat.value}</p>
                          <p className="text-xs text-slate-500">{stat.label}</p>
                        </div>
                      ))}
                    </div>

                    <div className="px-5 py-4">
                      <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-slate-400">Loans</h3>
                      {detail.loans.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                          No items checked out yet. Press Start borrowing, then the coordinator taps their card at the kiosk and taps the items one by one.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                          {detail.loans.map((loan) => (
                            <li key={loan.id}>
                              <button
                                type="button"
                                onClick={() => openLoan(loan.id)}
                                className="group flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50"
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-medium text-slate-900">{loan.asset.name}</span>
                                  <span className="block font-mono text-xs text-slate-500">{loan.asset.assetCode} · {loan.loanNo}</span>
                                </span>
                                <span className="hidden min-w-0 shrink text-right text-xs text-slate-500 sm:block">
                                  {loan.borrower?.name ?? borrowerName(loan)}
                                </span>
                                <span className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${SlugStatus(loan.status)}`}>{formatEnum(loan.status)}</span>
                                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-slate-500" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </>
                ) : null}
              </>
            )}
          </section>
        </div>
      </div>

      {dialog && <EventFormDialog event={dialog.event} onClose={() => setDialog(null)} />}

      {eventToClose && (
        <PopUpModal
          title="Close Event"
          label="close"
          noun="event"
          onHandleCancelAction={() => setEventToClose(null)}
          onHandleConfirmAction={confirmClose}
          isLoading={closeEvent.isPending}
        />
      )}

      {kioskFor && <EventKioskDialog event={kioskFor.event} kind={kioskFor.kind} onClose={() => setKioskFor(null)} />}

      {borrowerFor && (
        <BorrowerDialog
          title="Event borrower"
          subtitle={borrowerFor.title}
          scopeNote={`Applies to all ${openLoans.length} open loan${openLoans.length === 1 ? "" : "s"} of this event.`}
          initial={openLoans[0]?.borrower ?? null}
          onSubmit={(data) => setBorrower.mutateAsync({ id: borrowerFor.id, data })}
          onClose={() => setBorrowerFor(null)}
        />
      )}
    </div>
  );
}
