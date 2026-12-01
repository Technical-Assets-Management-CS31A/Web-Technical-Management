import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Ban, CreditCard, TriangleAlert, UserRoundX } from "lucide-react";
import type { AuthCardDto, CardStatus, UserDto } from "../../../@types/types";
import { useAllUsers, useRevokeAuthCard, useUpdateAuthCard } from "../../../hooks/userHooks";
import { showToast } from "../../../components/AppToast";
import { cardStatusErrorMessage } from "../../../lib/cardErrors";
import { formatEnum, fullName } from "../../../lib/utils";
import { UserData, canEnrollCards, canHoldCard, canManageAccounts } from "../../../utils/usersData/userData";
import { AUTH_CARDS_CONTENT as T } from "../../../constants/authCardsContent";

export type StatusFilter = (typeof T.statusFilters)[number]["value"];
export type CardRow = { card: AuthCardDto; instructor: UserDto };


export const useAuthCardsViewModel = () => {
  const viewer = UserData();
  const canManage = canManageAccounts(viewer.role);
  const canEnroll = canEnrollCards(viewer.role);

  const { data: users = [], isPending, isError, error, refetch } = useQuery(useAllUsers());
  const updateCard = useUpdateAuthCard();
  const revokeCard = useRevokeAuthCard();
  const [cardToReplace, setCardToReplace] = useState<{ card: AuthCardDto; ownerName: string } | null>(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [registerFor, setRegisterFor] = useState<{ userId?: string } | null>(null);
  const [cardToRevoke, setCardToRevoke] = useState<AuthCardDto | null>(null);
  const [kioskAddFor, setKioskAddFor] = useState<UserDto | null>(null);

  // Cardholders: instructors and event coordinators.
  const instructors = useMemo(
    () => users.filter((u) => (u.role === "INSTRUCTOR" || u.isEventCoordinator) && !u.deletedAt).sort((a, b) => fullName(a).localeCompare(fullName(b))),
    [users],
  );

  const rows = useMemo<CardRow[]>(
    () =>
      instructors
        .flatMap((instructor) => (instructor.authCards ?? []).map((card) => ({ card, instructor })))
        // Newest first: the last card issued is at the top.
        .sort((a, b) => Date.parse(b.card.issuedAt) - Date.parse(a.card.issuedAt)),
    [instructors],
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows
      .filter((row) => status === "all" || row.card.status === status)
      .filter(
        ({ card, instructor }) =>
          !q || [card.cardUid, fullName(instructor), instructor.employeeNo, instructor.email].some((v) => v?.toLowerCase().includes(q)),
      );
  }, [rows, search, status]);

  const withoutCard = instructors.filter((u) => !u.authCards?.some((c) => c.status === "ACTIVE"));
  const countByStatus = (s: CardStatus) => rows.filter((row) => row.card.status === s).length;
  const instructorsWithActive = instructors.length - withoutCard.length;

  const stats = [
    { label: T.stats.active, value: countByStatus("ACTIVE"), sub: T.stats.activeSub(instructorsWithActive), icon: CreditCard },
    { label: T.stats.lost, value: countByStatus("LOST"), sub: T.stats.lostSub, icon: TriangleAlert },
    { label: T.stats.revoked, value: countByStatus("REVOKED"), sub: T.stats.revokedSub, icon: Ban },
    { label: T.stats.noCard, value: withoutCard.length, sub: T.stats.noCardSub, icon: UserRoundX },
  ];

  // Lost and revoked go through POST /auth-cards/{id}/revoke (audited as AUTH_CARD_LOST / _REVOKED);
  // "found" sets a lost card back to ACTIVE with PUT.
  const setCardStatus = (card: AuthCardDto, next: CardStatus, onDone?: () => void) => {
    const callbacks = {
      onSuccess: () => showToast.success(T.toast.updated, T.toast.updatedMessage(card.cardUid, formatEnum(next))),
      onError: (err: unknown) => showToast.error(T.toast.failed, cardStatusErrorMessage(err, T.toast.failedMessage)),
      onSettled: onDone,
    };
    if (next === "ACTIVE") updateCard.mutate({ cardId: card.id, data: { status: next } }, callbacks);
    else revokeCard.mutate({ cardId: card.id, status: next }, callbacks);
  };

  const isUpdating = (card: AuthCardDto) =>
    (updateCard.isPending && updateCard.variables?.cardId === card.id) ||
    (revokeCard.isPending && revokeCard.variables?.cardId === card.id);

  const canKioskAdd = (user: UserDto) => canEnroll && canHoldCard(user);

  return {
    viewer,
    canManage,
    canEnroll,
    canKioskAdd,
    kioskAddFor,
    setKioskAddFor,
    users,
    isPending,
    isError,
    error,
    refetch,
    updateCard,
    revokeCard,
    cardToReplace,
    setCardToReplace,
    search,
    setSearch,
    status,
    setStatus,
    registerFor,
    setRegisterFor,
    cardToRevoke,
    setCardToRevoke,
    instructors,
    rows,
    filteredRows,
    withoutCard,
    countByStatus,
    instructorsWithActive,
    stats,
    setCardStatus,
    isUpdating,
  };
};

export type AuthCardsViewModel = ReturnType<typeof useAuthCardsViewModel>;
