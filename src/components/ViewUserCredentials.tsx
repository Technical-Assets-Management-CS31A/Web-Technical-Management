import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
    Mail,
    Hash,
    CalendarPlus,
    CalendarClock,
    CalendarCheck,
    CreditCard,
    DoorOpen,
    Nfc,
    Plus,
    ShieldCheck,
    Snowflake,
    UserRound,
} from "lucide-react";
import type { AuthCardDto, CardStatus, UserDto } from "../@types/types";
import { FormattedDateTime } from "./FormattedDateTime";
import { formatEnum, formatRole, fullName, initials, normalizeHexUid } from "../lib/utils";
import CardStatusPill from "./CardStatusPill";
import { ArchiveDialog, DeletedNotice, DetailHeader, DetailSection, InfoRow, InitialsAvatar, NeutralBadge } from "./ArchiveDetailShell";
import { useAddAuthCard, useLiftFreeze, useRevokeAuthCard, useUpdateAuthCard, useViolations } from "../hooks/userHooks";
import { freezesByInstructor } from "../lib/violations";
import { useAllRooms } from "../hooks/assetHooks";
import { VIOLATIONS_CONTENT as VT } from "../constants/violationsContent";
import { UserData, canEnrollCards, canHoldCard, canManageAccounts, canResolvePenalties } from "../utils/usersData/userData";
import { cardErrorMessage, cardStatusErrorMessage } from "../lib/cardErrors";
import AddCardKioskDialog from "./AddCardKioskDialog";
import ReasonDialog from "./ReasonDialog";
import { showToast } from "./AppToast";
import { TextInput, getErrorMessage } from "./form/FormKit";

type ViewUserCredentialsProps = {
    user: UserDto;
    isOpen: boolean;
    onClose: () => void;
};

const ViewUserCredentials = ({ user, isOpen, onClose }: ViewUserCredentialsProps) => {
    const viewer = UserData();
    const { data: rooms = [] } = useQuery(useAllRooms());
    const addCard = useAddAuthCard();
    const updateCard = useUpdateAuthCard();
    const revokeCard = useRevokeAuthCard();
    const cardBusy = updateCard.isPending || revokeCard.isPending;
    const liftFreeze = useLiftFreeze();
    const [newCardUid, setNewCardUid] = useState("");
    const [liftFreezeId, setLiftFreezeId] = useState<string | null>(null);
    // Freezes only come from GET /violations (GET /users has no freeze fields); staff only, as the backend enforces.
    const canSeeFreezes = canResolvePenalties(viewer.role);
    const { data: violations } = useQuery(useViolations(canSeeFreezes && isOpen && user.role === "INSTRUCTOR"));
    const [isKioskAddOpen, setIsKioskAddOpen] = useState(false);

    if (!isOpen) return null;

    const isInstructor = user.role === "INSTRUCTOR";
    const freezes = freezesByInstructor(violations?.instructors).get(user.id) ?? [];
    const canManage = canManageAccounts(viewer.role);
    const defaultRoom = rooms.find((room) => room.id === user.defaultRoomId);
    // Cards belong to instructors and event coordinators. authCards lists every card, newest first.
    const isCardholder = isInstructor || user.isEventCoordinator;
    const cards = user.authCards ?? [];
    const activeCards = cards.filter((card) => card.status === "ACTIVE");
    const cardHistory = cards.filter((card) => card.status !== "ACTIVE");
    const canKioskAdd = canEnrollCards(viewer.role) && canHoldCard(user);

    const handleAddCard = () => {
        const cardUid = normalizeHexUid(newCardUid);
        if (!cardUid) return;
        addCard.mutate(
            { userId: user.id, data: { cardUid, status: "ACTIVE" } },
            {
                onSuccess: () => {
                    setNewCardUid("");
                    showToast.success("Card Registered", `Card ${cardUid} is now active.`);
                },
                onError: (err) => showToast.error("Card Not Saved", cardErrorMessage(err, "Failed to register card.")),
            },
        );
    };

    // Lost and revoked use POST /auth-cards/{id}/revoke; "found" puts a lost card back to ACTIVE.
    const handleCardStatus = (cardId: string, status: CardStatus) => {
        const callbacks = { onError: (err: unknown) => showToast.error("Card Not Updated", cardStatusErrorMessage(err, "Failed to update card.")) };
        if (status === "ACTIVE") updateCard.mutate({ cardId, data: { status } }, callbacks);
        else revokeCard.mutate({ cardId, status }, callbacks);
    };

    // The same physical card can appear more than once (revoked, then issued again), so key on id.
    const renderCard = (card: AuthCardDto) => (
        <div key={card.id} className={`flex items-center gap-3 bg-white px-4 py-3 ${card.status === "ACTIVE" ? "" : "text-slate-400"}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                <CreditCard className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
                <p className={`truncate font-mono text-sm font-medium ${card.status === "ACTIVE" ? "text-slate-900" : "text-slate-500"}`}>{card.cardUid}</p>
                <p className="text-xs text-slate-500">Issued {FormattedDateTime(card.issuedAt)}</p>
            </div>
            <CardStatusPill status={card.status} />
            {canManage && card.status === "ACTIVE" && (
                <div className="flex gap-1">
                    <button type="button" onClick={() => handleCardStatus(card.id, "LOST")} disabled={cardBusy} className="rounded-md px-2 py-1 text-xs font-medium text-amber-700 hover:bg-amber-50 disabled:opacity-50">Lost</button>
                    <button type="button" onClick={() => handleCardStatus(card.id, "REVOKED")} disabled={cardBusy} className="rounded-md px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50">Revoke</button>
                </div>
            )}
            {canManage && card.status === "LOST" && (
                <button type="button" onClick={() => handleCardStatus(card.id, "ACTIVE")} disabled={cardBusy} className="rounded-md px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50">Found</button>
            )}
        </div>
    );

    return (
        <ArchiveDialog label={formatRole(user.role)} icon={ShieldCheck} titleId="user-detail-title" recordId={user.id} recordIdLabel="User ID" onClose={onClose}>
            <DetailHeader
                titleId="user-detail-title"
                title={fullName(user)}
                subtitle={user.email}
                avatar={<InitialsAvatar initials={initials(user) || "?"} />}
                badges={
                    <>
                        <NeutralBadge icon={ShieldCheck}>{formatRole(user.role)}</NeutralBadge>
                        <NeutralBadge>{formatEnum(user.status)}</NeutralBadge>
                        {user.isEventCoordinator && <NeutralBadge icon={CalendarCheck}>Event coordinator</NeutralBadge>}
                    </>
                }
            />

            {user.deletedAt && <DeletedNotice deletedAt={user.deletedAt} subject="account" />}

            {/* Approval freezes: the instructor can't approve on mobile until staff lift every one */}
            {isInstructor && freezes.length > 0 && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3">
                    <div className="flex items-start gap-3 text-sm">
                        <Snowflake className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                        <div>
                            <p className="font-medium text-sky-900">
                                Approvals frozen · {freezes.length} active freeze{freezes.length !== 1 ? "s" : ""}
                            </p>
                            <p className="text-sky-800/80">This instructor cannot approve borrows on mobile until every freeze is lifted.</p>
                        </div>
                    </div>
                    <ul className="mt-3 divide-y divide-sky-100 overflow-hidden rounded-lg border border-sky-100 bg-white">
                        {freezes.map((freeze) => (
                            <li key={freeze.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                                <div className="min-w-0 flex-1">
                                    <p className="font-medium text-slate-900">
                                        {VT.detail.markReason[freeze.reason] ?? freeze.reason}
                                        <span className="ml-2 font-mono text-xs font-normal text-slate-500">{freeze.loanNo}</span>
                                    </p>
                                    <p className="text-xs text-slate-500">Since {FormattedDateTime(freeze.frozenAt)}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setLiftFreezeId(freeze.id)}
                                    className="shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-sky-800 transition-colors hover:bg-sky-50"
                                >
                                    Lift freeze
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            <DetailSection title="Account" columns={2}>
                <InfoRow icon={Hash} label="Employee No." value={user.employeeNo} mono copyable />
                <InfoRow icon={Mail} label="Email" value={user.email} href={`mailto:${user.email}`} copyable />
                <InfoRow icon={UserRound} label="Role" value={formatRole(user.role)} />
                {isInstructor && <InfoRow icon={DoorOpen} label="Default room" value={defaultRoom ? `${defaultRoom.code} — ${defaultRoom.name}` : null} />}
                <InfoRow icon={CalendarPlus} label="Created" value={FormattedDateTime(user.createdAt)} />
                <InfoRow icon={CalendarClock} label="Updated" value={FormattedDateTime(user.updatedAt)} />
            </DetailSection>

            {/* RFID authorization cards: the instructor taps one at the kiosk to authorize a checkout */}
            {isCardholder && (
                <section>
                    <div className="mb-2 flex items-center justify-between gap-3">
                        <h3 className="text-xs font-medium uppercase tracking-wider text-slate-400">Authorization cards</h3>
                        {canKioskAdd && (
                            <button
                                type="button"
                                onClick={() => setIsKioskAddOpen(true)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700"
                            >
                                <Nfc className="h-3.5 w-3.5" />
                                Add card
                            </button>
                        )}
                    </div>
                    <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                        {activeCards.length === 0 && (
                            <p className="bg-white px-4 py-3 text-sm italic text-slate-400">No active card. This {isInstructor ? "instructor" : "coordinator"} cannot start a kiosk checkout.</p>
                        )}
                        {activeCards.map((card) => renderCard(card))}
                        {cardHistory.length > 0 && (
                            <p className="bg-slate-50/60 px-4 py-2 text-xs font-medium uppercase tracking-wider text-slate-400">History</p>
                        )}
                        {cardHistory.map((card) => renderCard(card))}
                        {canManage && (
                            <div className="flex items-center gap-2 bg-slate-50/60 px-4 py-3">
                                <TextInput
                                    value={newCardUid}
                                    onChange={(e) => setNewCardUid(e.target.value)}
                                    placeholder="Or type a card UID, e.g. 04A3B2C1"
                                    aria-label="New card UID"
                                    className="font-mono"
                                />
                                <button
                                    type="button"
                                    onClick={handleAddCard}
                                    disabled={!newCardUid.trim() || addCard.isPending}
                                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
                                >
                                    <Plus className="h-4 w-4" />
                                    Register UID
                                </button>
                            </div>
                        )}
                    </div>
                </section>
            )}

            {isKioskAddOpen && <AddCardKioskDialog user={user} onClose={() => setIsKioskAddOpen(false)} />}

            {liftFreezeId && (
                <ReasonDialog
                    title="Lift approval freeze"
                    subtitle={fullName(user)}
                    confirmLabel="Lift freeze"
                    tone="success"
                    isSubmitting={liftFreeze.isPending}
                    onClose={() => setLiftFreezeId(null)}
                    onConfirm={(reason) =>
                        liftFreeze.mutate(
                            { id: liftFreezeId, data: { reason } },
                            {
                                onSuccess: () => {
                                    setLiftFreezeId(null);
                                    showToast.success(
                                        "Freeze Lifted",
                                        freezes.length > 1
                                            ? `${freezes.length - 1} freeze${freezes.length - 1 !== 1 ? "s" : ""} still active for ${fullName(user)}.`
                                            : `${fullName(user)} can approve borrows again.`,
                                    );
                                },
                                onError: (err) => showToast.error("Not Lifted", getErrorMessage(err, "Failed to lift freeze.")),
                            },
                        )
                    }
                />
            )}
        </ArchiveDialog>
    );
};

export default ViewUserCredentials;
