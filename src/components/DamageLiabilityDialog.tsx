import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HandCoins } from "lucide-react";
import type { AssetDto } from "../@types/types";
import { useAllLoans } from "../hooks/loanHooks";
import { useAssignDamageLiability } from "../hooks/assetHooks";
import { borrowerName } from "../lib/loanFilters";
import { FormattedDateTime } from "./FormattedDateTime";
import { showToast } from "./AppToast";
import { Field, FormAlert, FormDialog, FormSection, SelectInput, TextInput, getErrorMessage } from "./form/FormKit";

/*
 * Damage is never charged automatically (PRD-GAPS Q1, E5). Once an asset is DAMAGED, staff choose the loan whose
 * borrower is liable (usually the latest) and the repair cost. A loan can carry one damage liability.
 */
export default function DamageLiabilityDialog({ asset, onClose }: { asset: AssetDto; onClose: () => void }) {
  const assign = useAssignDamageLiability();
  const { data: loans = [], isPending } = useQuery(useAllLoans({ assetId: asset.id }));
  const sorted = useMemo(
    () => [...loans].sort((a, b) => new Date(b.checkedOutAt).getTime() - new Date(a.checkedOutAt).getTime()),
    [loans],
  );

  const [loanId, setLoanId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState<{ loanId?: string; amount?: string }>({});
  const [submitError, setSubmitError] = useState("");

  // Default to the asset's latest loan once the list arrives.
  const selected = loanId || sorted[0]?.id || "";
  const loan = sorted.find((l) => l.id === selected);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    const next = {
      loanId: selected ? undefined : "Choose the loan",
      amount: amount.trim() && Number.isFinite(value) && value > 0 ? undefined : "Enter the repair cost, more than 0",
    };
    setErrors(next);
    if (next.loanId || next.amount) return;

    assign.mutate(
      { id: asset.id, data: { loanId: selected, amount: Math.round(value * 100) / 100, notes: notes.trim() || null } },
      {
        onSuccess: () => {
          showToast.success("Liability Recorded", `${loan ? borrowerName(loan) : "Borrower"} · ${asset.assetCode}`);
          onClose();
        },
        onError: (err) => setSubmitError(getErrorMessage(err, "Failed to record the liability.")),
      },
    );
  };

  return (
    <FormDialog
      title="Assign damage liability"
      subtitle={`${asset.assetCode} · ${asset.name}`}
      icon={HandCoins}
      size="md"
      tone="danger"
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={assign.isPending}
      submitLabel="Record liability"
      submitDisabled={!isPending && sorted.length === 0}
      footerNote="Shows on the borrower's standing until it is settled on the Violations page."
    >
      <FormSection title="Who is liable">
        {!isPending && sorted.length === 0 ? (
          <FormAlert tone="error">This asset has never been lent, so there is no borrower to hold liable.</FormAlert>
        ) : (
          <Field label="Loan" htmlFor="damage-loan" required error={errors.loanId} hint="Usually the most recent loan">
            <SelectInput id="damage-loan" value={selected} onChange={(e) => setLoanId(e.target.value)} disabled={isPending}>
              {isPending && <option value="">Loading loans…</option>}
              {sorted.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.loanNo} · {l.borrower?.name ?? borrowerName(l)} · {FormattedDateTime(l.checkedOutAt)}
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
      </FormSection>

      <FormSection title="Amount">
        <Field label="Repair cost (PHP)" htmlFor="damage-amount" required error={errors.amount}>
          <TextInput
            id="damage-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setErrors((p) => ({ ...p, amount: undefined })); }}
            placeholder="0.00"
            error={!!errors.amount}
          />
        </Field>
        <Field label="Notes" htmlFor="damage-notes" optional>
          <TextInput id="damage-notes" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} placeholder="What was damaged" />
        </Field>
      </FormSection>

      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}
