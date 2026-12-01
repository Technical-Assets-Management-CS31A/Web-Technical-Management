import { useState } from "react";
import { RefreshCcw } from "lucide-react";
import type { AuthCardDto } from "../@types/types";
import { useReplaceAuthCard } from "../hooks/userHooks";
import { normalizeHexUid } from "../lib/utils";
import { cardErrorMessage } from "../lib/cardErrors";
import { showToast } from "./AppToast";
import { Field, FormAlert, FormDialog, FormSection, SelectInput, TextInput } from "./form/FormKit";

const HEX_UID = /^[0-9A-F]{8,20}$/;

/** Lost or damaged card: retires the old UID and issues a new card to the same person in one step. */
export default function ReplaceCardDialog({ card, ownerName, onClose }: { card: AuthCardDto; ownerName: string; onClose: () => void }) {
  const replace = useReplaceAuthCard();
  const [newCardUid, setNewCardUid] = useState("");
  const [oldStatus, setOldStatus] = useState<"LOST" | "REVOKED">(card.status === "LOST" ? "LOST" : "REVOKED");
  const [error, setError] = useState<string>();
  const [submitError, setSubmitError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const uid = normalizeHexUid(newCardUid);
    const next = !uid ? "New card UID is required" : !HEX_UID.test(uid) ? "Use 8 to 20 hexadecimal characters" : uid === card.cardUid ? "Use a different card" : undefined;
    setError(next);
    if (next) return;

    replace.mutate(
      { cardId: card.id, newCardUid: uid, oldStatus },
      {
        onSuccess: () => {
          showToast.success("Card Replaced", `${ownerName} now holds card ${uid}.`);
          onClose();
        },
        onError: (err) => setSubmitError(cardErrorMessage(err, "Failed to replace the card.")),
      },
    );
  };

  return (
    <FormDialog
      title="Replace card"
      subtitle={`${ownerName} · ${card.cardUid}`}
      icon={RefreshCcw}
      size="md"
      onClose={onClose}
      onSubmit={handleSubmit}
      isSubmitting={replace.isPending}
      submitLabel="Replace card"
      footerNote="The old card stays in the history as lost or revoked."
    >
      <FormSection title="New card">
        <Field label="New card UID" htmlFor="replace-uid" required error={error} hint="Type it or tap the card on a USB reader">
          <TextInput
            id="replace-uid"
            autoFocus
            value={newCardUid}
            onChange={(e) => { setNewCardUid(e.target.value); setError(undefined); setSubmitError(""); }}
            className="font-mono uppercase"
            error={!!error}
          />
        </Field>
        <Field label="Old card becomes" htmlFor="replace-old-status">
          <SelectInput id="replace-old-status" value={oldStatus} onChange={(e) => setOldStatus(e.target.value as "LOST" | "REVOKED")}>
            <option value="LOST">Lost</option>
            <option value="REVOKED">Revoked</option>
          </SelectInput>
        </Field>
      </FormSection>
      {submitError && <FormAlert tone="error">{submitError}</FormAlert>}
    </FormDialog>
  );
}
