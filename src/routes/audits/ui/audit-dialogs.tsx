import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardCheck, PackagePlus, Play, Upload } from "lucide-react";
import type { RoomDto } from "../../../@types/types";
import { useAddToRoster, useImportAudit, useStartAudit } from "../../../hooks/auditHooks";
import { useFilteredAssets } from "../../../hooks/assetHooks";
import { showToast } from "../../../components/AppToast";
import { Field, FormAlert, FormDialog, FormSection, SelectInput, TextInput, getErrorMessage } from "../../../components/form/FormKit";

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;

function RoomSelect({ id, rooms, value, onChange, error }: { id: string; rooms: RoomDto[]; value: string; onChange: (id: string) => void; error?: string }) {
  return (
    <SelectInput id={id} value={value} onChange={(e) => onChange(e.target.value)} error={!!error}>
      <option value="">Select a room</option>
      {rooms.map((r) => (
        <option key={r.id} value={r.id}>{r.code} — {r.name}</option>
      ))}
    </SelectInput>
  );
}

/** Starts an audit of one room. Scans then come from the mobile app, or are typed or read in on this page. */
export function StartAuditDialog({
  rooms,
  initialRoomId = "",
  onCreated,
  onClose,
}: {
  rooms: RoomDto[];
  initialRoomId?: string;
  onCreated: (auditId: string) => void;
  onClose: () => void;
}) {
  const start = useStartAudit();
  const [roomId, setRoomId] = useState(initialRoomId);
  const [error, setError] = useState<string>();
  const [submitError, setSubmitError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomId) return setError("Choose the room to audit");
    start.mutate(roomId, {
      onSuccess: (res) => {
        showToast.success("Audit Started", rooms.find((r) => r.id === roomId)?.code ?? "");
        onCreated(res.audit.id);
        onClose();
      },
      onError: (err) => setSubmitError(getErrorMessage(err, "Failed to start the audit.")),
    });
  };

  return (
    <FormDialog
      title="Start audit"
      subtitle="Physical count of one room's assets"
      icon={ClipboardCheck}
      size="md"
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={start.isPending}
      submitLabel="Start audit"
      submitIcon={Play}
      footerNote="Completing the audit records every unscanned roster item as missing."
    >
      <FormSection title="Room">
        <Field label="Room" htmlFor="audit-room" required error={error}>
          <RoomSelect id="audit-room" rooms={rooms} value={roomId} onChange={(id) => { setRoomId(id); setError(undefined); }} error={error} />
        </Field>
      </FormSection>
      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}

/** A checklist exported from Room rosters, filled in on paper or in a spreadsheet, becomes a completed audit. */
export function ImportAuditDialog({ rooms, onCreated, onClose }: { rooms: RoomDto[]; onCreated: (auditId: string) => void; onClose: () => void }) {
  const importAudit = useImportAudit();
  const [roomId, setRoomId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<{ roomId?: string; file?: string }>({});
  const [submitError, setSubmitError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = {
      roomId: roomId ? undefined : "Choose the room the checklist is for",
      file: !file ? "Choose the filled-in checklist" : file.size > MAX_IMPORT_BYTES ? "The file is larger than 2 MB" : undefined,
    };
    setErrors(next);
    if (next.roomId || next.file || !file) return;
    importAudit.mutate(
      { roomId, file },
      {
        onSuccess: (res) => {
          showToast.success("Checklist Imported", `${res.audit.matchedCount ?? 0} found, ${res.audit.missingCount ?? 0} missing`);
          onCreated(res.audit.id);
          onClose();
        },
        onError: (err) => setSubmitError(getErrorMessage(err, "Failed to import the checklist.")),
      },
    );
  };

  return (
    <FormDialog
      title="Import checklist"
      subtitle="CSV or XLSX with a found column"
      icon={Upload}
      size="md"
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={importAudit.isPending}
      submitLabel="Import"
      submitIcon={Upload}
      footerNote="Rows marked Y, YES, TRUE, 1 or X in the found column count as found."
    >
      <FormSection title="Checklist">
        <Field label="Room" htmlFor="import-room" required error={errors.roomId}>
          <RoomSelect id="import-room" rooms={rooms} value={roomId} onChange={(id) => { setRoomId(id); setErrors((p) => ({ ...p, roomId: undefined })); }} error={errors.roomId} />
        </Field>
        <Field label="File" htmlFor="import-file" required error={errors.file} hint="Export it from Room rosters, mark what was found, then upload it here">
          <input
            id="import-file"
            type="file"
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setErrors((p) => ({ ...p, file: undefined })); }}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-200"
          />
        </Field>
      </FormSection>
      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}

/** Makes this room the home room of the chosen assets (they then belong on its roster). */
export function AddToRosterDialog({ room, onClose }: { room: RoomDto; onClose: () => void }) {
  const add = useAddToRoster();
  const { data: assets = [], isPending } = useQuery(useFilteredAssets({}));
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState("");

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets
      .filter((a) => !a.deletedAt && a.homeRoomId !== room.id && a.status !== "RETIRED")
      .filter((a) => !q || [a.assetCode, a.name, a.category?.name].some((v) => v?.toLowerCase().includes(q)))
      .slice(0, 100);
  }, [assets, query, room.id]);

  const toggle = (id: string) => setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (picked.length === 0) return setSubmitError("Choose at least one asset.");
    add.mutate(
      { roomId: room.id, assetIds: picked },
      {
        onSuccess: (res) => {
          showToast.success("Roster Updated", `${res.moved ?? picked.length} asset(s) now belong to ${room.code}.`);
          onClose();
        },
        onError: (err) => setSubmitError(getErrorMessage(err, "Failed to update the roster.")),
      },
    );
  };

  return (
    <FormDialog
      title="Add assets to roster"
      subtitle={`${room.code} — ${room.name}`}
      icon={PackagePlus}
      size="lg"
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={add.isPending}
      submitLabel={picked.length ? `Move ${picked.length} here` : "Move here"}
      footerNote="Changes each asset's home room. Print QR labels for them from the Assets page."
    >
      <FormSection title={`Assets${picked.length ? ` · ${picked.length} selected` : ""}`}>
        <Field label="Find assets" htmlFor="roster-search" hint={isPending ? "Loading assets…" : "Assets whose home is another room"}>
          <TextInput id="roster-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Code, name or category" autoComplete="off" />
        </Field>
        <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
          {candidates.length === 0 ? (
            <li className="px-3 py-4 text-center text-sm text-slate-500">{isPending ? "Loading…" : "No assets match."}</li>
          ) : (
            candidates.map((a) => (
              <li key={a.id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                  <input type="checkbox" checked={picked.includes(a.id)} onChange={() => toggle(a.id)} />
                  <span className="font-mono text-xs text-slate-500">{a.assetCode}</span>
                  <span className="truncate text-slate-900">{a.name}</span>
                  <span className="ml-auto shrink-0 text-xs text-slate-400">{a.category?.name}</span>
                </label>
              </li>
            ))
          )}
        </ul>
      </FormSection>
      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}
