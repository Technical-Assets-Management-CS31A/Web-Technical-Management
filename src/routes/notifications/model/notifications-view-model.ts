import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { NotificationDto } from "../../../@types/types";
import { useMarkNotificationRead, useNotifications } from "../../../hooks/notificationHooks";
import { showToast } from "../../../components/AppToast";
import { getErrorMessage } from "../../../components/form/FormKit";

export type NotificationFilter = "all" | "unread";

export const useNotificationsViewModel = () => {
  const navigate = useNavigate();
  const query = useQuery(useNotifications());
  const markRead = useMarkNotificationRead();
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [markingAll, setMarkingAll] = useState(false);

  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const unreadCount = query.data?.unreadCount ?? 0;
  const visible = filter === "unread" ? items.filter((n) => !n.readAt) : items;

  const open = (n: NotificationDto) => {
    if (!n.readAt) markRead.mutate(n.id);
    if (n.loanId) navigate({ to: "/home/loans/$loanId", params: { loanId: n.loanId } });
  };

  // The backend marks one at a time; send them together and report the ones that failed.
  const markAllRead = async () => {
    const unread = items.filter((n) => !n.readAt);
    if (unread.length === 0) return;
    setMarkingAll(true);
    const results = await Promise.allSettled(unread.map((n) => markRead.mutateAsync(n.id)));
    setMarkingAll(false);
    const failed = results.filter((r) => r.status === "rejected");
    if (failed.length) {
      const reason = (failed[0] as PromiseRejectedResult).reason;
      showToast.error("Some Not Marked", getErrorMessage(reason, `${failed.length} notification(s) could not be marked read.`));
    }
  };

  return { query, items, visible, unreadCount, filter, setFilter, open, markAllRead, markingAll };
};

export type NotificationsViewModel = ReturnType<typeof useNotificationsViewModel>;
