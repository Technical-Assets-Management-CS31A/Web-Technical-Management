import { infiniteQueryOptions, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { listNotificationsApi, markNotificationReadApi } from "../api/notification_api";
import { runPurgeApi } from "../api/retention_api";

export const NOTIFICATIONS_KEY = ["notifications"] as const;

// Polled as a fallback: the hub sends no "notification created" event, but the events that create
// notifications (warning.issued, loan.overdue, borrower.flagged) also refresh this key (lib/realtime.ts).
export const useNotifications = () =>
  queryOptions({
    queryKey: NOTIFICATIONS_KEY,
    queryFn: () => listNotificationsApi({ pageSize: 20 }),
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });

const ALL_PAGE_SIZE = 50;

/** Every notification, newest first, loaded 50 at a time (the Notifications page). Same key root, so it refreshes with the badge. */
export const useAllNotifications = (unread: boolean) =>
  infiniteQueryOptions({
    queryKey: [...NOTIFICATIONS_KEY, "all", { unread }],
    queryFn: ({ pageParam }) => listNotificationsApi({ unread, page: pageParam, pageSize: ALL_PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    staleTime: 30 * 1000,
  });

/**
 * Marks every unread notification read, including ones on pages not loaded yet. The backend marks one
 * at a time, so this collects the unread ids page by page, then sends them together.
 */
export const useMarkAllNotificationsRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["notifications-read-all"],
    mutationFn: async () => {
      const ids: string[] = [];
      for (let page = 1; ; page++) {
        const res = await listNotificationsApi({ unread: true, page, pageSize: 100 });
        ids.push(...res.items.map((n) => n.id));
        if (res.items.length === 0 || page * res.pageSize >= res.total) break;
      }
      const results = await Promise.allSettled(ids.map((id) => markNotificationReadApi(id)));
      return { total: ids.length, failed: results.filter((r) => r.status === "rejected").length };
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });
};

export const useMarkNotificationRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationReadApi,
    mutationKey: ["notification-read"],
    onSuccess: () => queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEY }),
  });
};

// ── Data retention (admin) ───────────────────────────────────────────────────

/** Deleting templates or photos changes enrollment and loan screens; refresh what shows them. */
export const useRunPurge = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: runPurgeApi,
    mutationKey: ["data-retention"],
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["loans"] });
      queryClient.invalidateQueries({ queryKey: ["activity-logs"] });
    },
  });
};
