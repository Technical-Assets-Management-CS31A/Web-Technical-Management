import { useState } from "react";
import { isAxiosError } from "axios";
import { IdCard, Search, ShieldAlert, UserCheck } from "lucide-react";
import type { BorrowerCheckDto, BorrowerRequest, LoanBorrowerDto } from "../@types/types";
import { useCheckBorrower } from "../hooks/loanHooks";
import { showToast } from "./AppToast";
import { Field, FormAlert, FormDialog, FormSection, TextInput, getErrorMessage } from "./form/FormKit";

/*
 * Event loan borrower record (PRD-GAPS Q1, E1): who actually holds the items.
 * The backend answers 409 with a `check` in two cases, and the dialog walks staff through both:
 *  - BORROWER_POSSIBLE_MATCH: the ID number belongs to someone else on file -> confirm it is the same person.
 *  - BORROWER_FLAGGED: the person has open problems -> a written override reason hands the items over anyway.
 */

type Props = {
  title: string;
  subtitle?: string;
  /** What the save applies to, shown under the form ("2 open loans") */
  scopeNote?: string;
  initial?: LoanBorrowerDto | null;
  onSubmit: (data: BorrowerRequest) => Promise<unknown>;
  onClose: () => void;
};

const checkFrom = (err: unknown): { code?: string; check?: BorrowerCheckDto } => {
  if (!isAxiosError(err)) return {};
  const data = err.response?.data as { code?: string; check?: BorrowerCheckDto } | undefined;
  return { code: data?.code, check: data?.check };
};

export default function BorrowerDialog({ title, subtitle, scopeNote, initial, onSubmit, onClose }: Props) {
  const [name, setName] = useState(initial?.name ?? "");
  const [idNo, setIdNo] = useState(initial?.idNo ?? "");
  const [check, setCheck] = useState<BorrowerCheckDto | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [needsOverride, setNeedsOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [errors, setErrors] = useState<{ name?: string; idNo?: string; override?: string }>({});
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lookup = useCheckBorrower();

  // Any change to who it is starts the checks over.
  const resetChecks = () => {
    setCheck(null);
    setNeedsConfirm(false);
    setConfirmed(false);
    setNeedsOverride(false);
    setOverrideReason("");
    setSubmitError("");
  };

  const validate = () => {
    const next = {
      name: name.trim() ? (name.trim().length > 150 ? "Up to 150 characters" : undefined) : "Name is required",
      idNo: idNo.trim() ? (idNo.trim().length > 40 ? "Up to 40 characters" : undefined) : "ID number is required",
      override: needsOverride && overrideReason.trim().length < 3 ? "Give a reason of at least 3 characters" : undefined,
    };
    setErrors(next);
    return !Object.values(next).some(Boolean);
  };

  const runLookup = () => {
    if (!name.trim() || !idNo.trim()) {
      validate();
      return;
    }
    lookup.mutate(
      { name: name.trim(), idNo: idNo.trim() },
      {
        onSuccess: (result) => setCheck(result),
        onError: (err) => setSubmitError(getErrorMessage(err, "Could not check the borrower.")),
      },
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (needsConfirm && !confirmed) {
      setSubmitError("Confirm that this is the person on file, or correct the name.");
      return;
    }
    setIsSubmitting(true);
    setSubmitError("");
    try {
      await onSubmit({
        name: name.trim(),
        idNo: idNo.trim(),
        confirmPossibleMatch: confirmed || undefined,
        overrideReason: needsOverride ? overrideReason.trim() : undefined,
      });
      showToast.success("Borrower Saved", `${name.trim()} (${idNo.trim()})`);
      onClose();
    } catch (err) {
      const { code, check: serverCheck } = checkFrom(err);
      if (serverCheck) setCheck(serverCheck);
      if (code === "BORROWER_POSSIBLE_MATCH") {
        setNeedsConfirm(true);
        setSubmitError("The ID number belongs to someone else on file. Confirm it is the same person, or correct the name.");
      } else if (code === "BORROWER_FLAGGED") {
        setNeedsOverride(true);
        setSubmitError("This borrower has open problems. Technical staff were notified. Give a reason to hand the items over anyway.");
      } else {
        setSubmitError(getErrorMessage(err, "Failed to save the borrower."));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <FormDialog
      title={title}
      subtitle={subtitle}
      icon={IdCard}
      size="md"
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={isSubmitting}
      submitLabel={needsOverride ? "Save with override" : "Save borrower"}
      submitIcon={UserCheck}
      tone={needsOverride ? "danger" : "primary"}
      footerNote={scopeNote}
    >
      <FormSection title="Person holding the items">
        <Field label="Full name" htmlFor="borrower-name" required error={errors.name} hint="As on their ID">
          <TextInput
            id="borrower-name"
            value={name}
            maxLength={150}
            error={!!errors.name}
            onChange={(e) => { setName(e.target.value); setErrors((p) => ({ ...p, name: undefined })); resetChecks(); }}
          />
        </Field>
        <Field label="ID number" htmlFor="borrower-id" required error={errors.idNo} hint="Student number for students">
          <TextInput
            id="borrower-id"
            value={idNo}
            maxLength={40}
            className="font-mono"
            error={!!errors.idNo}
            onChange={(e) => { setIdNo(e.target.value); setErrors((p) => ({ ...p, idNo: undefined })); resetChecks(); }}
          />
        </Field>
        <div>
          <button
            type="button"
            onClick={runLookup}
            disabled={lookup.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            {lookup.isPending ? "Checking…" : "Check borrower"}
          </button>
        </div>
      </FormSection>

      {check && <CheckSummary check={check} />}

      {needsConfirm && (
        <label className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <input type="checkbox" className="mt-0.5" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          <span>
            This is {check?.candidate?.fullName ?? "the person on file"}
            {check?.candidate?.idNo ? ` (${check.candidate.idNo})` : ""}.
          </span>
        </label>
      )}

      {needsOverride && (
        <Field label="Override reason" htmlFor="borrower-override" required error={errors.override} hint="Saved in the audit log">
          <textarea
            id="borrower-override"
            rows={3}
            maxLength={2000}
            value={overrideReason}
            onChange={(e) => { setOverrideReason(e.target.value); setErrors((p) => ({ ...p, override: undefined })); }}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </Field>
      )}

      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}

function CheckSummary({ check }: { check: BorrowerCheckDto }) {
  const matchText =
    check.match === "STUDENT"
      ? `Matches student ${check.candidate?.fullName ?? ""}`.trim()
      : check.match === "POSSIBLE_MATCH"
        ? `ID number belongs to ${check.candidate?.fullName ?? "someone else"}`
        : "Not on file: recorded as an outside borrower";
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
      <p className="flex items-center gap-2 text-slate-700">
        <UserCheck className="h-4 w-4 text-slate-400" />
        {matchText}
      </p>
      {check.flags.length > 0 ? (
        <ul className="space-y-1">
          {check.flags.map((flag) => (
            <li key={`${flag.code}-${flag.detail}`} className="flex items-start gap-2 text-rose-700">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {flag.detail}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-emerald-700">No open problems.</p>
      )}
    </div>
  );
}
