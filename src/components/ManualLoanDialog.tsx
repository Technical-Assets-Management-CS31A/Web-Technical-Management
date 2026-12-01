import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ClipboardPen, Search } from "lucide-react";
import type { ManualLoanRequest } from "../@types/types";
import { useAllRooms, useFilteredAssets } from "../hooks/assetHooks";
import { useAllStations } from "../hooks/roomHooks";
import { useAllStudents } from "../hooks/userHooks";
import { useCreateManualLoan } from "../hooks/loanHooks";
import { fileToBase64 } from "../lib/download";
import { showToast } from "./AppToast";
import { Field, FormAlert, FormDialog, FormSection, SelectInput, TextInput, getErrorMessage } from "./form/FormKit";

/*
 * E13 manual loan: staff record a borrow from the web when the counter kiosk, the room station, or both are down.
 * Staff attestation and a written reason replace the fingerprint, photo and instructor approval. The backend
 * applies the same student and item checks as the kiosk (blocked, on hold, loan cap, item available).
 */

const CLASS_LENGTHS = [90, 120, 150, 180] as const;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

type Errors = Partial<Record<"studentId" | "assetIds" | "destinationRoomId" | "reason" | "paperRef" | "photo", string>>;

export default function ManualLoanDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const create = useCreateManualLoan();
  const { data: students = [], isPending: studentsLoading } = useQuery(useAllStudents());
  const { data: assets = [], isPending: assetsLoading } = useQuery(
    useFilteredAssets({ status: "IN_STORAGE", type: "BORROWABLE" }),
  );
  const { data: rooms = [] } = useQuery(useAllRooms());
  const { data: stations = [] } = useQuery(useAllStations());

  const [studentQuery, setStudentQuery] = useState("");
  const [studentId, setStudentId] = useState("");
  const [assetQuery, setAssetQuery] = useState("");
  const [assetIds, setAssetIds] = useState<string[]>([]);
  const [destinationRoomId, setDestinationRoomId] = useState("");
  const [classLengthMinutes, setClassLength] = useState<number>(90);
  const [roomStationDown, setRoomStationDown] = useState(false);
  const [reason, setReason] = useState("");
  const [paperRef, setPaperRef] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState("");

  const clear = (key: keyof Errors) => {
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSubmitError("");
  };

  const activeStudents = useMemo(() => students.filter((s) => !s.deletedAt && s.status === "ACTIVE"), [students]);
  const studentMatches = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return [];
    return activeStudents
      .filter((s) => [s.studentNo, `${s.firstName} ${s.lastName}`, s.section?.code].some((v) => v?.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [activeStudents, studentQuery]);
  const student = activeStudents.find((s) => s.id === studentId);

  // Borrowable, live items in storage; the category must be borrowable too.
  const lendable = useMemo(
    () => assets.filter((a) => !a.deletedAt && a.category?.isBorrowable !== false && a.condition !== "DAMAGED"),
    [assets],
  );
  const assetMatches = useMemo(() => {
    const q = assetQuery.trim().toLowerCase();
    return lendable
      .filter((a) => !q || [a.assetCode, a.name, a.category?.name].some((v) => v?.toLowerCase().includes(q)))
      .slice(0, 50);
  }, [lendable, assetQuery]);

  // A destination is an active classroom with a room station (LoanRules.Destinations).
  const destinations = useMemo(() => {
    const withStation = new Set(stations.filter((s) => s.type === "ROOM_STATION" && !s.deletedAt).map((s) => s.roomId));
    return rooms
      .filter((r) => !r.deletedAt && r.status === "ACTIVE" && !r.isStorage && withStation.has(r.id))
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [rooms, stations]);

  const toggleAsset = (id: string) => {
    setAssetIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    clear("assetIds");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Errors = {
      studentId: studentId ? undefined : "Choose the student",
      assetIds: assetIds.length ? undefined : "Choose at least one item",
      destinationRoomId: destinationRoomId ? undefined : "Choose the destination room",
      reason: !reason.trim() ? "Say why the kiosk was bypassed" : reason.trim().length > 200 ? "Up to 200 characters" : undefined,
      paperRef: paperRef.trim().length > 40 ? "Up to 40 characters" : undefined,
      photo: photo && (photo.type !== "image/jpeg" || photo.size > MAX_PHOTO_BYTES) ? "A JPEG up to 2 MB" : undefined,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    let photoBase64: string | null = null;
    try {
      photoBase64 = photo ? await fileToBase64(photo) : null;
    } catch {
      setErrors((prev) => ({ ...prev, photo: "Could not read the photo" }));
      return;
    }

    const body: ManualLoanRequest = {
      studentId,
      assetIds,
      destinationRoomId,
      classLengthMinutes,
      roomStationDown,
      reason: reason.trim(),
      paperRef: paperRef.trim() || null,
      photo: photoBase64,
    };
    create.mutate(body, {
      onSuccess: (loans) => {
        showToast.success("Manual Loan Recorded", `${loans.length} item${loans.length === 1 ? "" : "s"} lent to ${student ? `${student.firstName} ${student.lastName}` : "the student"}`);
        onClose();
        if (loans.length === 1) navigate({ to: "/home/loans/$loanId", params: { loanId: loans[0].id } });
      },
      onError: (err) => {
        const message = getErrorMessage(err, "Failed to record the loan.");
        setSubmitError(message);
        showToast.error("Not Recorded", message);
      },
    });
  };

  return (
    <FormDialog
      title="Record manual loan"
      subtitle="Use only while the counter kiosk or the room station is down"
      icon={ClipboardPen}
      size="xl"
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={create.isPending}
      submitLabel={assetIds.length > 1 ? `Lend ${assetIds.length} items` : "Lend item"}
      footerNote="The same student and item checks as the kiosk apply. No instructor is frozen for a manual loan."
    >
      <FormSection title="Student">
        <Field label="Find student" htmlFor="manual-student" required error={errors.studentId} hint={studentsLoading ? "Loading students…" : "Search by name, number or section"}>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <TextInput
              id="manual-student"
              className="pl-9"
              value={student ? `${student.firstName} ${student.lastName} · ${student.studentNo}` : studentQuery}
              onChange={(e) => { setStudentId(""); setStudentQuery(e.target.value); clear("studentId"); }}
              placeholder="e.g. 2023-00123 or Dela Cruz"
              error={!!errors.studentId}
              autoComplete="off"
            />
          </div>
        </Field>
        {!student && studentMatches.length > 0 && (
          <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {studentMatches.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => { setStudentId(s.id); clear("studentId"); }}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <span className="truncate text-slate-900">{s.firstName} {s.lastName}</span>
                  <span className="shrink-0 font-mono text-xs text-slate-500">{s.studentNo} · {s.section?.code}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {student && student.standing !== "GOOD" && (
          <FormAlert tone="error">
            {student.firstName} is {student.standing.toLowerCase()}
            {student.hasActiveHold ? " and has a profile hold" : ""}. The server will refuse the loan if they cannot borrow.
          </FormAlert>
        )}
      </FormSection>

      <FormSection title={`Items${assetIds.length ? ` · ${assetIds.length} selected` : ""}`}>
        <Field label="Find items" htmlFor="manual-assets" required error={errors.assetIds} hint={assetsLoading ? "Loading items…" : "Borrowable items in storage"}>
          <TextInput id="manual-assets" value={assetQuery} onChange={(e) => setAssetQuery(e.target.value)} placeholder="Code, name or category" autoComplete="off" />
        </Field>
        <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
          {assetMatches.length === 0 ? (
            <li className="px-3 py-4 text-center text-sm text-slate-500">{assetsLoading ? "Loading…" : "No available items match."}</li>
          ) : (
            assetMatches.map((a) => (
              <li key={a.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                  <input type="checkbox" checked={assetIds.includes(a.id)} onChange={() => toggleAsset(a.id)} />
                  <span className="font-mono text-xs text-slate-500">{a.assetCode}</span>
                  <span className="truncate text-slate-900">{a.name}</span>
                  <span className="ml-auto shrink-0 text-xs text-slate-400">{a.category?.name}</span>
                </label>
              </li>
            ))
          )}
        </ul>
      </FormSection>

      <FormSection title="Class" columns={2}>
        <Field label="Destination room" htmlFor="manual-room" required error={errors.destinationRoomId} hint="Classrooms with a room station">
          <SelectInput id="manual-room" value={destinationRoomId} onChange={(e) => { setDestinationRoomId(e.target.value); clear("destinationRoomId"); }} error={!!errors.destinationRoomId}>
            <option value="">Select a room</option>
            {destinations.map((r) => (
              <option key={r.id} value={r.id}>{r.code} — {r.name}</option>
            ))}
          </SelectInput>
        </Field>
        <Field label="Class length" htmlFor="manual-length" required>
          <SelectInput id="manual-length" value={classLengthMinutes} onChange={(e) => setClassLength(Number(e.target.value))}>
            {CLASS_LENGTHS.map((m) => (
              <option key={m} value={m}>{m / 60} h{m % 60 ? ` ${m % 60} min` : ""}</option>
            ))}
          </SelectInput>
        </Field>
        <label className="flex items-start gap-2 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" className="mt-0.5" checked={roomStationDown} onChange={(e) => setRoomStationDown(e.target.checked)} />
          <span>
            The room station is down too
            <span className="block text-xs text-slate-500">No arrival check: the item is not expected to be tapped in the room.</span>
          </span>
        </label>
      </FormSection>

      <FormSection title="Record">
        <Field label="Reason" htmlFor="manual-reason" required error={errors.reason} hint="Saved in the audit log">
          <TextInput id="manual-reason" value={reason} maxLength={200} onChange={(e) => { setReason(e.target.value); clear("reason"); }} placeholder="e.g. Counter kiosk offline since 10:00" error={!!errors.reason} />
        </Field>
        <Field label="Paper slip number" htmlFor="manual-ref" optional error={errors.paperRef}>
          <TextInput id="manual-ref" value={paperRef} maxLength={40} onChange={(e) => { setPaperRef(e.target.value); clear("paperRef"); }} className="font-mono" error={!!errors.paperRef} />
        </Field>
        <Field label="Photo proof" htmlFor="manual-photo" optional error={errors.photo} hint="The slip, or the student with the item. JPEG up to 2 MB.">
          <input
            id="manual-photo"
            type="file"
            accept="image/jpeg"
            onChange={(e) => { setPhoto(e.target.files?.[0] ?? null); clear("photo"); }}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
          />
        </Field>
      </FormSection>

      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}
