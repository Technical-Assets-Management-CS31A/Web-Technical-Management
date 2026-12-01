import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import type { EventDto, EventForm } from "../@types/types";
import { useAllRooms } from "../hooks/assetHooks";
import { useAllUsers } from "../hooks/userHooks";
import { useCreateEvent, useUpdateEvent } from "../hooks/eventHooks";
import { fullName } from "../lib/utils";
import { showToast } from "./AppToast";
import { Field, FormAlert, FormDialog, FormSection, SelectInput, TextInput, getErrorMessage } from "./form/FormKit";

// F5 event (FR-5.1). The coordinator must be an active account flagged as event coordinator; they unlock
// batch checkout at the kiosk with their card. Closing is a separate action on the Events page.

type Errors = Partial<Record<keyof EventForm, string>>;

/** ISO -> the value a datetime-local input wants, in the browser's time zone. */
const toLocalInput = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const toForm = (event?: EventDto): EventForm => ({
  title: event?.title ?? "",
  venueText: event?.venueText ?? "",
  venueRoomId: event?.venueRoomId ?? "",
  startsAt: toLocalInput(event?.startsAt),
  endsAt: toLocalInput(event?.endsAt),
  coordinatorUserId: event?.coordinator.id ?? "",
  status: event && event.status !== "CLOSED" ? event.status : undefined,
});

export default function EventFormDialog({ event, onClose }: { event?: EventDto; onClose: () => void }) {
  const isNew = !event;
  const create = useCreateEvent();
  const update = useUpdateEvent();
  const isPending = create.isPending || update.isPending;
  const { data: users = [] } = useQuery(useAllUsers());
  const { data: rooms = [] } = useQuery(useAllRooms());

  const coordinators = useMemo(
    () =>
      users
        .filter((u) => u.isEventCoordinator && u.status === "ACTIVE" && !u.deletedAt)
        .sort((a, b) => fullName(a).localeCompare(fullName(b))),
    [users],
  );
  const liveRooms = useMemo(
    () => rooms.filter((r) => !r.deletedAt).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })),
    [rooms],
  );

  const [values, setValues] = useState<EventForm>(() => toForm(event));
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState("");

  const onChange = <K extends keyof EventForm>(key: K, value: EventForm[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSubmitError("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const starts = values.startsAt ? new Date(values.startsAt).getTime() : NaN;
    const ends = values.endsAt ? new Date(values.endsAt).getTime() : NaN;
    const next: Errors = {
      title: !values.title.trim() ? "Title is required" : values.title.trim().length > 150 ? "Up to 150 characters" : undefined,
      venueText: !values.venueText.trim() ? "Venue is required" : values.venueText.trim().length > 150 ? "Up to 150 characters" : undefined,
      startsAt: Number.isFinite(starts) ? undefined : "Start time is required",
      endsAt: !Number.isFinite(ends) ? "End time is required" : Number.isFinite(starts) && ends <= starts ? "Must be after the start" : undefined,
      coordinatorUserId: values.coordinatorUserId ? undefined : "Choose the coordinator",
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    const callbacks = {
      onSuccess: () => {
        showToast.success(isNew ? "Event Created" : "Event Updated", values.title.trim());
        onClose();
      },
      onError: (err: unknown) => {
        const message = getErrorMessage(err, isNew ? "Failed to create the event." : "Failed to update the event.");
        setSubmitError(message);
        showToast.error(isNew ? "Not Created" : "Not Updated", message);
      },
    };
    if (event) update.mutate({ id: event.id, data: values }, callbacks);
    else create.mutate({ ...values, status: undefined }, callbacks);
  };

  return (
    <FormDialog
      title={isNew ? "New event" : "Edit event"}
      subtitle={isNew ? "Items are lent in a batch to the coordinator" : event.title}
      icon={CalendarClock}
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={isPending}
      submitLabel={isNew ? "Create event" : "Save changes"}
      footerNote={<><span className="text-rose-500">*</span> Required fields</>}
    >
      <FormSection title="Event">
        <Field label="Title" htmlFor="event-title" required error={errors.title}>
          <TextInput id="event-title" value={values.title} maxLength={150} onChange={(e) => onChange("title", e.target.value)} placeholder="Intramurals 2026 — Sound system" error={!!errors.title} />
        </Field>
        <Field label="Venue" htmlFor="event-venue" required error={errors.venueText} hint="Where the items go, as people call it">
          <TextInput id="event-venue" value={values.venueText} maxLength={150} onChange={(e) => onChange("venueText", e.target.value)} placeholder="Gymnasium" error={!!errors.venueText} />
        </Field>
        <Field label="Venue room" htmlFor="event-room" optional hint="If the venue is a room with a station, arrivals are verified there">
          <SelectInput id="event-room" value={values.venueRoomId} onChange={(e) => onChange("venueRoomId", e.target.value)}>
            <option value="">No room</option>
            {liveRooms.map((r) => (
              <option key={r.id} value={r.id}>{r.code} — {r.name}</option>
            ))}
          </SelectInput>
        </Field>
      </FormSection>

      <FormSection title="When" columns={2}>
        <Field label="Starts" htmlFor="event-starts" required error={errors.startsAt}>
          <TextInput id="event-starts" type="datetime-local" value={values.startsAt} onChange={(e) => onChange("startsAt", e.target.value)} error={!!errors.startsAt} />
        </Field>
        <Field label="Ends" htmlFor="event-ends" required error={errors.endsAt} hint="Open loans go overdue after this plus the grace period">
          <TextInput id="event-ends" type="datetime-local" value={values.endsAt} onChange={(e) => onChange("endsAt", e.target.value)} error={!!errors.endsAt} />
        </Field>
      </FormSection>

      <FormSection title="People">
        <Field
          label="Coordinator"
          htmlFor="event-coordinator"
          required
          error={errors.coordinatorUserId}
          hint={coordinators.length ? "Accounts flagged as event coordinator" : "No account is flagged as event coordinator yet (People → edit account)"}
        >
          <SelectInput id="event-coordinator" value={values.coordinatorUserId} onChange={(e) => onChange("coordinatorUserId", e.target.value)} error={!!errors.coordinatorUserId}>
            <option value="">Select a coordinator</option>
            {coordinators.map((u) => (
              <option key={u.id} value={u.id}>{fullName(u)} · {u.employeeNo}</option>
            ))}
          </SelectInput>
        </Field>
        {!isNew && (
          <Field label="Status" htmlFor="event-status" hint="Close the event from the Events page when it is over">
            <SelectInput id="event-status" value={values.status ?? "SCHEDULED"} onChange={(e) => onChange("status", e.target.value as EventForm["status"])}>
              <option value="SCHEDULED">Scheduled</option>
              <option value="ACTIVE">Active</option>
              <option value="CANCELLED">Cancelled</option>
            </SelectInput>
          </Field>
        )}
      </FormSection>

      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}
