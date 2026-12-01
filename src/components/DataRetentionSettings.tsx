import { useState } from "react";
import { Camera, Fingerprint, Loader2, Printer, TriangleAlert } from "lucide-react";
import type { PurgeResultDto } from "../@types/types";
import { PURGE_CONFIRM_WORD, purgeSummaryHtmlApi, type PurgeKind } from "../api/retention_api";
import { useRunPurge } from "../hooks/notificationHooks";
import { showToast } from "./AppToast";
import { FormattedDateTime } from "./FormattedDateTime";
import { getErrorMessage } from "./form/FormKit";

/*
 * End-of-project deletion (G5, biometric consent letter section 5). Admin only and irreversible: the backend
 * refuses unless the body carries the word DELETE, so the admin types it here. Ledger, loan and audit-log rows
 * are kept; encrypted backups still hold the data until they expire.
 */

const PURGES: { kind: PurgeKind; title: string; description: string; icon: React.ElementType }[] = [
  {
    kind: "biometrics",
    title: "Delete all fingerprint templates",
    description: "Every enrolled finger of every student. Students must enroll again before they can borrow at the kiosk.",
    icon: Fingerprint,
  },
  {
    kind: "checkout-photos",
    title: "Delete all checkout photos",
    description: "Every counter-webcam photo and manual-loan proof photo. Loans keep their records without the picture.",
    icon: Camera,
  },
];

export default function DataRetentionSettings() {
  const purge = useRunPurge();
  const [armed, setArmed] = useState<PurgeKind | null>(null);
  const [typed, setTyped] = useState("");
  const [results, setResults] = useState<PurgeResultDto[]>([]);
  const [printing, setPrinting] = useState("");

  const run = (kind: PurgeKind) => {
    purge.mutate(kind, {
      onSuccess: (result) => {
        setResults((prev) => [result, ...prev]);
        setArmed(null);
        setTyped("");
        showToast.success("Data Deleted", Object.entries(result.counts).map(([k, n]) => `${n} ${k}`).join(", ") || "Nothing to delete.");
      },
      onError: (err) => showToast.error("Not Deleted", getErrorMessage(err, "The deletion did not run.")),
    });
  };

  // The record page needs the session token, so it is fetched and opened from a blob.
  const openRecord = async (purgeId: string) => {
    setPrinting(purgeId);
    try {
      const html = await purgeSummaryHtmlApi(purgeId);
      const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      showToast.error("Record Not Loaded", getErrorMessage(err, "Could not load the deletion record."));
    } finally {
      setPrinting("");
    }
  };

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        These deletions cannot be undone. Run them only at the end of the project, as the consent letter promises. Encrypted backups keep the data until they expire (14 days).
      </p>

      {PURGES.map(({ kind, title, description, icon: Icon }) => {
        const isArmed = armed === kind;
        return (
          <section key={kind} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                  <Icon className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
                  <p className="mt-0.5 text-sm text-slate-500">{description}</p>
                </div>
              </div>
              {!isArmed && (
                <button
                  type="button"
                  onClick={() => { setArmed(kind); setTyped(""); }}
                  disabled={purge.isPending}
                  className="shrink-0 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  Delete…
                </button>
              )}
            </div>

            {isArmed && (
              <div className="mt-4 space-y-2 rounded-lg border border-rose-200 bg-rose-50/50 p-3">
                <label htmlFor={`purge-${kind}`} className="block text-sm text-slate-700">
                  Type <span className="font-mono font-semibold">{PURGE_CONFIRM_WORD}</span> to confirm
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id={`purge-${kind}`}
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    autoComplete="off"
                    className="h-9 w-40 rounded-lg border border-slate-300 px-3 font-mono text-sm focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => run(kind)}
                    disabled={typed !== PURGE_CONFIRM_WORD || purge.isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                  >
                    {purge.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Delete permanently
                  </button>
                  <button
                    type="button"
                    onClick={() => setArmed(null)}
                    disabled={purge.isPending}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        );
      })}

      {results.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Deletion records</h3>
          <p className="mt-0.5 text-xs text-slate-500">Print and file these as evidence. They can also be found later in the activity logs.</p>
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {results.map((r) => (
              <li key={r.purgeId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900">{r.kind}</span>
                  <span className="block text-xs text-slate-500">
                    {FormattedDateTime(r.purgedAt)} · {Object.entries(r.counts).map(([k, n]) => `${n} ${k}`).join(", ") || "nothing deleted"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => openRecord(r.purgeId)}
                  disabled={printing === r.purgeId}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {printing === r.purgeId ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Printer className="h-3.5 w-3.5" />}
                  Open record
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
