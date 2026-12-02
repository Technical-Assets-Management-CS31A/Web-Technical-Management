import { api } from "./axios";
import { toListQuery, toPaged, unwrap } from "./paging";
import type { BorrowerRequest, EventDetailDto, EventDto, EventForm, EventKioskDto, EventListParams, LoanDto, Paged } from "../@types/types";

// F5 events (FR-5.1). Staff (ADMIN, TECH_STAFF) create and edit them; a coordinator runs the kiosk batch.

const event_end_point = "/events";

const toEventBody = (data: EventForm) => ({
  title: data.title.trim(),
  venueText: data.venueText.trim(),
  venueRoomId: data.venueRoomId || null,
  startsAt: new Date(data.startsAt).toISOString(),
  endsAt: new Date(data.endsAt).toISOString(),
  coordinatorUserId: data.coordinatorUserId,
  // PUT only: SCHEDULED, ACTIVE or CANCELLED. Ignored on create (a new event is SCHEDULED).
  status: data.status ?? null,
});

export const listEventsApi = async (params: EventListParams): Promise<Paged<EventDto>> => {
  const response = await api.get(event_end_point, { params: toListQuery(params) });
  return toPaged<EventDto>(response.data, params);
};

export const getEventApi = async (id: string): Promise<EventDetailDto> => {
  const response = await api.get(`${event_end_point}/${id}`);
  return unwrap(response.data);
};

export const createEventApi = async (data: EventForm): Promise<EventDto> => {
  const response = await api.post(event_end_point, toEventBody(data));
  return unwrap(response.data);
};

export const updateEventApi = async ({ id, data }: { id: string; data: EventForm }): Promise<EventDto> => {
  const response = await api.put(`${event_end_point}/${id}`, toEventBody(data));
  return unwrap(response.data);
};

/** Ends the event. Loans still out stay open until returned. */
export const closeEventApi = async (id: string): Promise<EventDto> => {
  const response = await api.post(`${event_end_point}/${id}/close`);
  return unwrap(response.data);
};

/** One borrower for every open loan of the event (the usual case: one person collects the lot). */
export const setEventBorrowerApi = async ({ id, data }: { id: string; data: BorrowerRequest }): Promise<{ loans: LoanDto[] }> => {
  const response = await api.put(`${event_end_point}/${id}/borrower`, data);
  return unwrap(response.data);
};

// ── Start borrowing / Start return at the kiosk (request kept in the API's memory, 90 s) ──

export const startEventKioskApi = async ({ id, type }: { id: string; type: EventKioskDto["kind"] }): Promise<EventKioskDto> => {
  const response = await api.post(`${event_end_point}/${id}/kiosk`, { type });
  return unwrap(response.data);
};

export const getEventKioskApi = async (requestId: string): Promise<EventKioskDto> => {
  const response = await api.get(`${event_end_point}/kiosk/${requestId}`);
  return unwrap(response.data);
};

export const cancelEventKioskApi = async (requestId: string): Promise<EventKioskDto> => {
  const response = await api.post(`${event_end_point}/kiosk/${requestId}/cancel`);
  return unwrap(response.data);
};
