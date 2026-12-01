import { useQuery } from "@tanstack/react-query";
import { useNotifications } from "./notificationHooks";

// Sidebar badge: the signed-in user's unread notifications. Shares the Notifications page's cache entry.
export const useUnreadNotificationCount = () => {
  const { data } = useQuery({ ...useNotifications(), retry: false });
  return data?.unreadCount ?? 0;
};
