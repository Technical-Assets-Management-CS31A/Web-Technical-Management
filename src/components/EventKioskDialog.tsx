import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, CreditCard, Loader2, RotateCcw, ScanLine, X, XCircle } from "lucide-react";
import type { EventDto, EventKioskDto } from "../@types/types";
import { cancelEventKioskApi, getEventKioskApi, startEventKioskApi } from "../api/event_api";
import { EVENTS_KEY, useGetEvent } from "../hooks/eventHooks";
import { useNow } from "../hooks/useNow";
import { getErrorMessage } from "./form/FormKit";

// "Start borrowing" / "Start return": the idle counter kiosk shows "Event borrowing <title>" and waits for the
// coordinator's card. That card opens the batch; items are then tapped one after another until OK at the kiosk.
// Same server-side desk as Add card: one request waits at a time and it lives 90 s.

const POLL_MS = 1500;

const TAP_ERRORS: Record<string, string> = {
  NOT_EVENT_COORDINATOR: "That card belongs to someone else. Only the event's coordinator can start it.",
  CARD_UNKNOWN: "That card is not registered or not active.",
  INSTRUCTOR_FROZEN: "The coordinator is frozen (an event loan is overdue or missing). Lift the freeze in Violations first.",
  NO_ACTIVE_EVENT: "This event can no longer lend items.",
  NO_EVENT_LOANS: "Nothing from this event is still out.",
};

type Props = {
  event: Pick<EventDto, "id" | "title">;
  kind: EventKioskDto["kind"];
  onClose: () => void;
};

export default function EventKioskDialog({ event, kind, onClose }: Props) {
  const queryClient = useQueryClient();
  const now = useNow(1000);
  const [requestId, setRequestId] = useState("");
  const [startError, setStartError] = useState("");
  const isBatch = kind === "EVENT_BATCH";

  const { data: request } = useQuery({
    queryKey: ["event-kiosk", requestId],
    queryFn: () => getEventKioskApi(requestId),
    enabled: !!requestId,
    retry: false,
    refetchInterval: (q) => (q.state.data && q.state.data.status !== "WAITING" ? false : POLL_MS),
  });
  const status = request?.status;
  const opened = status === "COMPLETED";

  // While the batch is open, follow the event so staff see each item land as it is tapped.
  const { data: detail } = useQuery({ ...useGetEvent(event.id), refetchInterval: opened ? POLL_MS : false });

  const waitingId = useRef("");
  waitingId.current = status === "WAITING" ? requestId : "";

  const begin = () => {
    setStartError("");
    setRequestId("");
    startEventKioskApi({ id: event.id, type: kind }).then(
      (r) => {
        queryClient.setQueryData(["event-kiosk", r.id], r);
        setRequestId(r.id);
      },
      (err) => setStartError(getErrorMessage(err, "Could not reach the kiosk.")),
    );
  };

  // Start once on open (the ref keeps StrictMode from starting twice); closing drops a request still waiting.
  // ponytail: no keepalive cancel on tab close, the request expires by itself in 90 s.
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      begin();
    }
    return () => {
      if (waitingId.current) cancelEventKioskApi(waitingId.current).catch(() => undefined);
      queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const secondsLeft = request ? Math.max(0, Math.ceil((Date.parse(request.expiresAt) - now) / 1000)) : 0;
  const tapError = status === "WAITING" && request?.lastError
    ? TAP_ERRORS[request.lastError.code] ?? request.lastError.detail
    : "";
  const counts = detail?.loanCounts;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-kiosk-title"
        className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2 id="event-kiosk-title" className="text-base font-semibold text-slate-900">{isBatch ? "Start borrowing" : "Start return"}</h2>
            <p className="truncate text-sm text-slate-500">{event.title}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-3 px-6 py-8 text-center" aria-live="polite">
          {opened ? (
            <>
              <ScanLine className="h-12 w-12 text-emerald-500" />
              <p className="text-sm font-medium text-slate-900">
                {isBatch ? "Batch open. Tap each item on the kiosk, one after another." : "Return open. Tap each item on the kiosk."}
              </p>
              <p className="text-xs text-slate-500">The coordinator presses OK on the kiosk when done. X takes back the last item.</p>
              {counts && (
                <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 tabular-nums">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  {counts.open} still out · {counts.returned} returned
                </p>
              )}
            </>
          ) : status === "EXPIRED" || status === "CANCELLED" ? (
            <>
              <XCircle className="h-12 w-12 text-rose-500" />
              <p className="text-sm font-medium text-slate-900">
                {status === "EXPIRED" ? "No card was tapped in time." : "Cancelled, or replaced by another kiosk request."}
              </p>
            </>
          ) : startError ? (
            <>
              <XCircle className="h-12 w-12 text-rose-500" />
              <p className="text-sm font-medium text-slate-900">{startError}</p>
            </>
          ) : status === "WAITING" ? (
            <>
              <span className="relative flex h-14 w-14 items-center justify-center">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-200 opacity-60" />
                <CreditCard className="relative h-10 w-10 text-blue-600" />
              </span>
              <p className="text-sm font-medium text-slate-900">Coordinator: tap your card on the counter kiosk.</p>
              <p className="text-xs text-slate-500 tabular-nums">Any idle counter kiosk · {secondsLeft}s left</p>
              {tapError && (
                <p className="mt-1 flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-left text-sm text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  {tapError}
                </p>
              )}
            </>
          ) : (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-label="Starting" />
              <p className="text-sm text-slate-600">Sending the request to the kiosk…</p>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50/60 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            {opened ? "Done" : status === "WAITING" ? "Cancel" : "Close"}
          </button>
          {(status === "EXPIRED" || status === "CANCELLED" || !!startError) && (
            <button type="button" onClick={begin} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
              <RotateCcw className="h-4 w-4" />
              Try again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
