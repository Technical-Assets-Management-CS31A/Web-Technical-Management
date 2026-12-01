import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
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
