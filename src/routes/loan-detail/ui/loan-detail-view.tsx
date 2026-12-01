import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router";
import { AlarmClock, ArrowLeft, CalendarClock, ClipboardPen, DoorOpen, FileText, GraduationCap, Hash, IdCard, Info, Presentation, SearchX, Timer, TriangleAlert, UserRound } from "lucide-react";
import type { LoanDto } from "../../../@types/types";
import { DetailSection, ImageLightbox, InfoRow, NeutralBadge, ZoomableImage } from "../../../components/ArchiveDetailShell";
import { FormattedDateTime } from "../../../components/FormattedDateTime";
import { SlugStatus } from "../../../components/SlugStatus";
import ReasonDialog from "../../../components/ReasonDialog";
import BorrowerDialog from "../../../components/BorrowerDialog";
import LiabilitySettleDialog from "../../../components/LiabilitySettleDialog";
import { showToast } from "../../../components/AppToast";
import { Field, SelectInput, TextInput, getErrorMessage } from "../../../components/form/FormKit";
import { formatEnum } from "../../../lib/utils";
import { amountError, minutesToText, parseAmount } from "../../../lib/loanDetail";
import { LOAN_DETAIL_CONTENT as T } from "../../../constants/loanDetailContent";
import { php, LIABILITY_TONE, DUE_TONE, DECISION_TONE, STEP_DOT, useLoanLiability, useLoanDetailContentViewModel, type LoanDetailViewModel } from "../model/loan-detail-view-model";

export default function LoanDetailView(vm: LoanDetailViewModel) {
  const {
    loan,
    isLoading,
    isError,
  } = vm;

  if (isLoading) return <LoanDetailSkeleton />;
  if (isError || !loan) return <LoanNotFound />;
  return <LoanDetailContent loan={loan} />;
}

function BackButton() {
  const router = useRouter();
  const navigate = useNavigate();
  const canGoBack = useCanGoBack();

  // Going back keeps the list's status/room filters; a direct visit falls back to the list.
  return (
    <button
      type="button"
      onClick={() => (canGoBack ? router.history.back() : navigate({ to: "/home/loans" }))}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 -ml-2 text-sm font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
    >
      <ArrowLeft className="h-4 w-4" />
      {T.back}
    </button>
  );
}

function LoanDetailContent({ loan: l }: { loan: LoanDto }) {
  const {
    markMissing,
    changeRoom,
    action,
    setAction,
    newRoomId,
    setNewRoomId,
    missingAmount,
    setMissingAmount,
    setMissingAmountTouched,
    zoomSrc,
    setZoomSrc,
    rooms,
    roomById,
    destination,
    isOut,
    isStaff,
    canSettle,
    asset,
    showLiability,
    missingAmountError,
    openMarkMissing,
    isEvent,
    isManual,
    canVoid,
    canSetBorrower,
    voidLoan,
    setBorrower,
    photoSrc,
    due,
    timeline,
    classLength,
    approvals,
  } = useLoanDetailContentViewModel(l);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 md:px-8 animate-in fade-in slide-in-from-bottom-2 duration-500 ease-out">
        <BackButton />

        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-blue-600">
              {T.eyebrow(formatEnum(l.type))} · <span className="font-mono normal-case">{l.loanNo}</span>
            </p>
            <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-slate-900">{l.asset.name}</h1>
            <p className="mt-0.5 font-mono text-sm text-slate-500">{l.asset.assetCode}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${SlugStatus(l.status)}`}>{formatEnum(l.status)}</span>
              {isOut && (
                <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${SlugStatus(l.custodyState)}`}>{formatEnum(l.custodyState)}</span>
              )}
              {l.lateArrivalWarningNo && <NeutralBadge icon={TriangleAlert}>Late warning #{l.lateArrivalWarningNo}</NeutralBadge>}
            </div>
          </div>

          {isStaff && isOut && (
            <div className="flex shrink-0 flex-wrap gap-2">
              {canSetBorrower && (
                <button
                  type="button"
                  onClick={() => setAction("borrower")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <IdCard className="h-4 w-4" />
                  {T.actions.setBorrower}
                </button>
              )}
              {canVoid && (
                <button
                  type="button"
                  onClick={() => setAction("void")}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {T.actions.voidLoan}
                </button>
              )}
              <button
                type="button"
                onClick={() => { setNewRoomId(l.destinationRoom?.id ?? ""); setAction("room"); }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {T.actions.changeRoom}
              </button>
              <button
                type="button"
                onClick={openMarkMissing}
                className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
              >
                {T.actions.markMissing}
              </button>
            </div>
          )}
        </header>

        {/* Photo + key facts */}
        <section className="grid gap-4 lg:grid-cols-5">
          <div className="space-y-2 lg:col-span-3">
            <ZoomableImage
              src={isEvent ? null : photoSrc}
              alt={T.photo.alt(l.loanNo)}
              label={T.photo.label}
              emptyLabel={T.photo.empty}
              className="aspect-[4/3] w-full"
              onZoom={setZoomSrc}
            />
            <p className="text-xs text-slate-500">{isEvent ? T.photo.eventCaption : T.photo.caption}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-2 lg:grid-cols-1 lg:content-start">
            {/* Due time */}
            <FactCard icon={AlarmClock} label={T.facts.due}>
              <p className="text-xl font-semibold tracking-tight text-slate-900">{FormattedDateTime(l.dueAt)}</p>
              <span
                className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ring-1 ring-inset ${
                  DUE_TONE[due.kind === "due" && due.soon ? "soon" : due.kind]
                }`}
              >
                {due.label}
              </span>
              <p className="mt-2 text-xs text-slate-500">{T.facts.dueFormula(classLength, l.graceMinutes)}</p>
            </FactCard>

            {/* Class length */}
            <FactCard icon={Timer} label={T.facts.classLength}>
              <p className="text-xl font-semibold tracking-tight text-slate-900">{classLength ?? T.facts.noClassLength}</p>
              <p className="mt-1 text-xs text-slate-500">{T.facts.classEnds(FormattedDateTime(l.classEndsAt) ?? "—")}</p>
            </FactCard>

            {/* Destination room */}
            <FactCard icon={DoorOpen} label={T.facts.room}>
              {l.destinationRoom ? (
                <>
                  <p className="text-xl font-semibold tracking-tight text-slate-900">{l.destinationRoom.code}</p>
                  <p className="mt-1 truncate text-xs text-slate-500">
                    {[l.destinationRoom.name, destination?.building, destination?.floor && `Floor ${destination.floor}`].filter(Boolean).join(" · ")}
                  </p>
                </>
              ) : (
                <p className="text-xl font-semibold tracking-tight text-slate-400">{T.facts.noRoom}</p>
              )}
            </FactCard>
          </div>
        </section>

        {showLiability && l.student && (
          <LiabilitySection loan={l} studentId={l.student.id} onSettle={() => setAction("settle")} />
        )}
        {canSettle && !l.student && l.status === "MISSING" && (
          <p className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            {T.liability.noStudent}
          </p>
        )}

        {/* Borrower + timeline */}
        <section className="grid gap-6 lg:grid-cols-2">
          <DetailSection title={isEvent ? T.sections.event : T.sections.borrower}>
            {isEvent ? (
              <>
                <InfoRow icon={CalendarClock} label={T.fields.event} value={l.event?.title} />
                <InfoRow icon={UserRound} label={T.fields.coordinator} value={l.coordinator?.fullName} />
                <InfoRow icon={IdCard} label={T.fields.borrower} value={l.borrower?.name ?? T.fields.noBorrower} />
                {l.borrower && <InfoRow icon={Hash} label={T.fields.borrowerId} value={l.borrower.idNo} mono copyable />}
              </>
            ) : (
              <>
                <InfoRow icon={GraduationCap} label={T.fields.student} value={l.student?.fullName} />
                <InfoRow icon={Hash} label={T.fields.studentNo} value={l.student?.studentNo} mono copyable />
                <InfoRow icon={GraduationCap} label={T.fields.section} value={l.student?.sectionCode} />
                <InfoRow icon={Presentation} label={T.fields.approvedBy} value={l.approvedBy?.fullName} />
              </>
            )}
          </DetailSection>

          <section>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">{T.sections.timeline}</h3>
            <ol className="rounded-xl border border-slate-200 bg-white px-4 py-3">
              {timeline.map((step, i) => (
                <li key={step.key} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < timeline.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-slate-200" aria-hidden />}
                  <span className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full ring-4 ${STEP_DOT[step.state]}`} aria-hidden />
                  <div className="min-w-0">
                    <p className={`text-sm font-medium ${step.state === "late" ? "text-rose-700" : step.state === "upcoming" ? "text-slate-500" : "text-slate-900"}`}>
                      {step.label}
                    </p>
                    {step.at && <p className="text-xs text-slate-500">{FormattedDateTime(step.at)}</p>}
                    {step.hint && <p className="text-xs text-amber-700">{step.hint}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </section>

        {/* Approval ledger */}
        <section>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">{T.sections.ledger}</h3>
          {approvals.length > 0 ? (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {approvals.map((a) => {
                const room = a.destinationRoomId ? roomById.get(a.destinationRoomId) : undefined;
                const roomLabel = room?.code ?? (a.destinationRoomId === l.destinationRoom?.id ? l.destinationRoom?.code : null);
                return (
                  <li key={a.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{a.instructor.fullName}</p>
                      <p className="text-xs text-slate-500">
                        {T.ledger.requested(FormattedDateTime(a.requestedAt) ?? "—")}
                        {a.decidedAt && ` · ${T.ledger.decided(FormattedDateTime(a.decidedAt) ?? "—")}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>{T.ledger.room}: <span className="font-medium text-slate-700">{roomLabel ?? "—"}</span></span>
                      <span>{T.ledger.classLength}: <span className="font-medium text-slate-700">{minutesToText(a.classLengthMinutes) ?? "—"}</span></span>
                      {a.decidedDevice && <span>{T.ledger.device}: <span className="font-medium text-slate-700">{a.decidedDevice}</span></span>}
                      <span className={`rounded-md px-2 py-0.5 font-medium ${DECISION_TONE[a.decision]}`}>{formatEnum(a.decision)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">{T.ledger.empty}</p>
          )}
        </section>

        {isManual && (
          <DetailSection title={T.sections.manual}>
            <InfoRow icon={UserRound} label={T.fields.recordedBy} value={l.createdBy?.fullName} />
            <InfoRow icon={ClipboardPen} label={T.fields.manualReason} value={l.manualReason} />
            <InfoRow icon={FileText} label={T.fields.paperRef} value={l.manualRef} mono />
          </DetailSection>
        )}

        {l.notes && (
          <section>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">{T.sections.notes}</h3>
            <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">{l.notes}</p>
          </section>
        )}

        <p className="flex items-start gap-2 text-xs text-slate-500">
          <Info className="mt-px h-3.5 w-3.5 shrink-0 text-slate-400" />
          {T.actions.readOnlyHint}
        </p>
      </div>

      {zoomSrc && <ImageLightbox src={zoomSrc} alt={T.photo.alt(l.loanNo)} onClose={() => setZoomSrc(null)} />}

      {action === "missing" && (
        <ReasonDialog
          title={T.missingDialog.title}
          subtitle={`${l.asset.assetCode} · ${l.loanNo}`}
          confirmLabel={T.missingDialog.confirm}
          tone="danger"
          fieldLabel={T.missingDialog.reasonLabel}
          placeholder={T.missingDialog.reasonPlaceholder}
          isSubmitting={markMissing.isPending}
          onClose={() => setAction(null)}
          onConfirm={(reason) => {
            setMissingAmountTouched(true);
            if (amountError(missingAmount)) return;
            markMissing.mutate(
              { id: l.id, data: { amount: parseAmount(missingAmount), note: reason } },
              {
                onSuccess: () => {
                  setAction(null);
                  showToast.warning(T.missingDialog.successTitle, T.missingDialog.success(l.asset.assetCode));
                },
                onError: (err) => showToast.error(T.errorTitle, getErrorMessage(err, T.missingDialog.error)),
              },
            );
          }}
        >
          <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">{T.missingDialog.warning}</p>
          <Field
            label={T.missingDialog.amount}
            htmlFor="missing-amount"
            error={missingAmountError}
            hint={asset ? T.missingDialog.amountHint(php.format(asset.replacementCost)) : T.missingDialog.amountHintUnknown}
          >
            <TextInput
              id="missing-amount"
              inputMode="decimal"
              value={missingAmount}
              onChange={(e) => setMissingAmount(e.target.value)}
              onBlur={() => setMissingAmountTouched(true)}
              error={!!missingAmountError}
              placeholder={asset ? undefined : "0.00"}
            />
          </Field>
        </ReasonDialog>
      )}

      {action === "void" && (
        <ReasonDialog
          title={T.voidDialog.title}
          subtitle={`${l.asset.assetCode} · ${l.loanNo}`}
          confirmLabel={T.voidDialog.confirm}
          tone="danger"
          fieldLabel={T.voidDialog.reasonLabel}
          placeholder={T.voidDialog.placeholder}
          isSubmitting={voidLoan.isPending}
          onClose={() => setAction(null)}
          onConfirm={(reason) =>
            voidLoan.mutate(
              { id: l.id, reason },
              {
                onSuccess: () => {
                  setAction(null);
                  showToast.success(T.voidDialog.successTitle, `${l.asset.assetCode} · ${l.loanNo}`);
                },
                onError: (err) => showToast.error(T.errorTitle, getErrorMessage(err, T.voidDialog.error)),
              },
            )
          }
        >
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{T.voidDialog.warning}</p>
        </ReasonDialog>
      )}

      {action === "borrower" && (
        <BorrowerDialog
          title={T.borrowerDialog.title}
          subtitle={`${l.asset.assetCode} · ${l.loanNo}`}
          initial={l.borrower}
          onSubmit={(data) => setBorrower.mutateAsync({ id: l.id, data })}
          onClose={() => setAction(null)}
        />
      )}

      {action === "settle" && l.student && <SettleDialogLoader loan={l} studentId={l.student.id} onClose={() => setAction(null)} />}

      {action === "room" && (
        <ReasonDialog
          title={T.roomDialog.title}
          subtitle={`${l.asset.assetCode} · ${l.loanNo}`}
          confirmLabel={T.roomDialog.confirm}
          isSubmitting={changeRoom.isPending}
          onClose={() => setAction(null)}
          onConfirm={(reason) => {
            if (!newRoomId) return;
            changeRoom.mutate(
              { id: l.id, data: { destinationRoomId: newRoomId, reason } },
              {
                onSuccess: () => {
                  setAction(null);
                  showToast.success(T.roomDialog.successTitle, T.roomDialog.success);
                },
                onError: (err) => showToast.error(T.errorTitle, getErrorMessage(err, T.roomDialog.error)),
              },
            );
          }}
        >
          <Field label={T.roomDialog.field} htmlFor="loan-room" required>
            <SelectInput id="loan-room" value={newRoomId} onChange={(e) => setNewRoomId(e.target.value)}>
              <option value="" disabled>{T.roomDialog.placeholder}</option>
              {rooms.filter((room) => !room.isStorage).map((room) => (
                <option key={room.id} value={room.id}>{room.code} — {room.name}</option>
              ))}
            </SelectInput>
          </Field>
        </ReasonDialog>
      )}
    </div>
  );
}

function LiabilitySection({ loan, studentId, onSettle }: { loan: LoanDto; studentId: string; onSettle: () => void }) {
  const { liability, isPending, isError } = useLoanLiability(studentId, loan.id);
  const L = T.liability;

  return (
    <section>
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">{L.section}</h3>
      {isPending ? (
        <div className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" aria-label={L.loading} />
      ) : isError ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-rose-700">{L.error}</p>
      ) : !liability ? (
        // A loan returned on time has nothing to settle; only say so when it was declared missing.
        loan.status === "MISSING" ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">{L.none}</p>
        ) : null
      ) : (
        <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xl font-semibold tracking-tight text-slate-900 tabular-nums">{php.format(liability.amount)}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${LIABILITY_TONE[liability.status]}`}>
                {L.status_[liability.status]}
              </span>
              {liability.reason && <NeutralBadge icon={TriangleAlert}>{L.reason_[liability.reason]}</NeutralBadge>}
            </div>
            <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
              {liability.receiptNo && (
                <div>
                  <dt className="inline">{L.receipt}: </dt>
                  <dd className="inline font-mono font-medium text-slate-700">{liability.receiptNo}</dd>
                </div>
              )}
              {liability.settledAt && (
                <div>
                  <dt className="inline">{L.settledAt}: </dt>
                  <dd className="inline font-medium text-slate-700">{FormattedDateTime(liability.settledAt)}</dd>
                </div>
              )}
            </dl>
            {liability.notes && <p className="text-sm text-slate-600">{liability.notes}</p>}
            {liability.status === "OUTSTANDING" && <p className="text-xs text-slate-500">{L.outstandingHint}</p>}
          </div>
          {liability.status === "OUTSTANDING" && (
            <button
              type="button"
              onClick={onSettle}
              className="shrink-0 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              {L.settle}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function SettleDialogLoader({ loan, studentId, onClose }: { loan: LoanDto; studentId: string; onClose: () => void }) {
  const { liability } = useLoanLiability(studentId, loan.id);
  if (!liability || liability.status !== "OUTSTANDING") return null;
  return <LiabilitySettleDialog loan={loan} liability={liability} onClose={onClose} />;
}

function FactCard({ icon: Icon, label, children }: { icon: React.ElementType; label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon className="h-4 w-4 text-slate-400" />
        {label}
      </p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function LoanNotFound() {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 md:px-8">
        <BackButton />
        <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
            <SearchX className="h-5 w-5 text-slate-400" />
          </span>
          <p className="text-sm font-semibold text-slate-900">{T.notFound.title}</p>
          <p className="mt-1 text-sm text-slate-500">{T.notFound.description}</p>
        </div>
      </div>
    </div>
  );
}

const Bone = ({ className = "" }: { className?: string }) => <div className={`animate-pulse rounded-lg bg-slate-200 ${className}`} />;

function LoanDetailSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50" aria-busy="true" aria-label={T.loading}>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 md:px-8">
        <Bone className="h-6 w-32" />
        <div className="space-y-2">
          <Bone className="h-3 w-40" />
          <Bone className="h-7 w-72 max-w-full" />
          <Bone className="h-4 w-28" />
        </div>
        <div className="grid gap-4 lg:grid-cols-5">
          <Bone className="aspect-[4/3] w-full rounded-xl lg:col-span-3" />
          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-2 lg:grid-cols-1 lg:content-start">
            {[0, 1, 2].map((i) => <Bone key={i} className="h-28 rounded-xl" />)}
          </div>
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Bone className="h-56 rounded-xl" />
          <Bone className="h-56 rounded-xl" />
        </div>
        <Bone className="h-24 rounded-xl" />
      </div>
    </div>
  );
}
