import { useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { NotificationDto } from "../../../@types/types";
import {
  useAllNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "../../../hooks/notificationHooks";
import { showToast } from "../../../components/AppToast";
import { getErrorMessage } from "../../../components/form/FormKit";

export type NotificationFilter = "all" | "unread";

export const useNotificationsViewModel = () => {
  const navigate = useNavigate();
  const [filter, setFilter] = useState<NotificationFilter>("all");

  // Every notification, 50 a page; "Load more" fetches the next page.
  const query = useInfiniteQuery(useAllNotifications(filter === "unread"));
  // The unread total comes from the badge query, so it is right even before every page is loaded.
  const { data: summary } = useQuery(useNotifications());
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();

  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  const total = query.data?.pages[0]?.total ?? 0;
  const unreadCount = summary?.unreadCount ?? query.data?.pages[0]?.unreadCount ?? 0;

  // Opening a notification does not mark it read; that is the "Mark read" button's job.
  const open = (n: NotificationDto) => {
    if (n.loanId) navigate({ to: "/home/loans/$loanId", params: { loanId: n.loanId } });
  };

  const markOneRead = (n: NotificationDto) =>
    markRead.mutate(n.id, {
      onError: (err) => showToast.error("Not Marked", getErrorMessage(err, "Could not mark the notification read.")),
    });

  const isMarking = (n: NotificationDto) => markRead.isPending && markRead.variables === n.id;

  const markAllRead = () =>
    markAll.mutate(undefined, {
      onSuccess: ({ total: count, failed }) => {
        if (failed) showToast.error("Some Not Marked", `${failed} of ${count} notification(s) could not be marked read.`);
        else if (count) showToast.success("All Read", `${count} notification${count === 1 ? "" : "s"} marked read.`);
      },
      onError: (err) => showToast.error("Not Marked", getErrorMessage(err, "Could not mark the notifications read.")),
    });

  return {
    query,
    items,
    total,
    unreadCount,
    filter,
    setFilter,
    open,
    markOneRead,
    isMarking,
    markAllRead,
    markingAll: markAll.isPending,
  };
};

export type NotificationsViewModel = ReturnType<typeof useNotificationsViewModel>;
