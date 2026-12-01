import { api } from "./axios";
import { unwrap } from "./paging";
import type { NotificationPageDto } from "../@types/types";

// The signed-in user's own notifications (late-arrival warnings, overdue loans, flagged borrowers, ...).

export const listNotificationsApi = async (
  { unread = false, page = 1, pageSize = 20 }: { unread?: boolean; page?: number; pageSize?: number } = {},
): Promise<NotificationPageDto> => {
  const response = await api.get("/notifications", { params: { unread, page, pageSize } });
  const body = unwrap<Partial<NotificationPageDto>>(response.data);
  return {
    items: body.items ?? [],
    page: body.page ?? page,
    pageSize: body.pageSize ?? pageSize,
    total: body.total ?? 0,
    unreadCount: body.unreadCount ?? 0,
  };
};

/** Safe to call twice: an already-read notification keeps its first readAt. */
export const markNotificationReadApi = async (id: string): Promise<{ id: string; readAt: string }> => {
  const response = await api.post(`/notifications/${id}/read`);
  return unwrap(response.data);
};
