import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { EventDto, EventKioskDto, EventStatus } from "../../../@types/types";
import { useCloseEvent, useEventPage, useGetEvent, useSetEventBorrower } from "../../../hooks/eventHooks";
import { useAllRooms } from "../../../hooks/assetHooks";
import { isOpenLoan } from "../../../lib/loanFilters";
import { showToast } from "../../../components/AppToast";
import { getErrorMessage } from "../../../components/form/FormKit";
import { UserData, canManageEvents, canStartEventKiosk } from "../../../utils/usersData/userData";

export type EventStatusFilter = "all" | EventStatus;

export const EVENT_STATUS_FILTERS: { value: EventStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "ACTIVE", label: "Active" },
  { value: "CLOSED", label: "Closed" },
  { value: "CANCELLED", label: "Cancelled" },
];

export const EVENT_STATUS_TONE: Record<EventStatus, string> = {
  SCHEDULED: "bg-blue-50 text-blue-700",
  ACTIVE: "bg-emerald-50 text-emerald-700",
  CLOSED: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-rose-50 text-rose-700",
};

export const PAGE_SIZE = 25;

export const useEventsViewModel = () => {
  const viewer = UserData();
  const canManage = canManageEvents(viewer.role);
  const canStartKiosk = canStartEventKiosk(viewer.role);
  const navigate = useNavigate();

  const [status, setStatus] = useState<EventStatusFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState("");
  const [dialog, setDialog] = useState<{ event?: EventDto } | null>(null);
  const [eventToClose, setEventToClose] = useState<EventDto | null>(null);
  const [borrowerFor, setBorrowerFor] = useState<EventDto | null>(null);
  const [kioskFor, setKioskFor] = useState<{ event: EventDto; kind: EventKioskDto["kind"] } | null>(null);

  const params = {
    page,
    pageSize: PAGE_SIZE,
    q: search.trim() || undefined,
    status: status === "all" ? undefined : status,
  };
  const listQuery = useQuery(useEventPage(params));
  const events = useMemo(() => listQuery.data?.items ?? [], [listQuery.data]);

  // Keep the chosen event while it is on this page; otherwise show the first one.
  const selected = events.find((e) => e.id === selectedId) ?? events[0];
  const detailQuery = useQuery(useGetEvent(selected?.id ?? ""));
  const detail = detailQuery.data;
  const openLoans = useMemo(() => (detail?.loans ?? []).filter(isOpenLoan), [detail]);

  const { data: rooms = [] } = useQuery(useAllRooms());
  const roomLabel = (id: string | null) => {
    const room = id ? rooms.find((r) => r.id === id) : undefined;
    return room ? `${room.code} — ${room.name}` : null;
  };

  const closeEvent = useCloseEvent();
  const setBorrower = useSetEventBorrower();

  const confirmClose = () => {
    if (!eventToClose) return;
    closeEvent.mutate(eventToClose.id, {
      onSuccess: () => showToast.success("Event Closed", eventToClose.title),
      onError: (err) => showToast.error("Not Closed", getErrorMessage(err, "Failed to close the event.")),
      onSettled: () => setEventToClose(null),
    });
  };

  const changeStatus = (s: EventStatusFilter) => {
    setStatus(s);
    setPage(1);
  };
  const changeSearch = (q: string) => {
    setSearch(q);
    setPage(1);
  };

  const openLoan = (loanId: string) => navigate({ to: "/home/loans/$loanId", params: { loanId } });

  return {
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
  };
};

export type EventsViewModel = ReturnType<typeof useEventsViewModel>;
