import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  closeEventApi,
  createEventApi,
  getEventApi,
  listEventsApi,
  setEventBorrowerApi,
  updateEventApi,
} from "../api/event_api";
import type { EventListParams } from "../@types/types";
import { LOANS_KEY } from "./loanHooks";

export const EVENTS_KEY = ["events"] as const;

export const useEventPage = (params: EventListParams) =>
  queryOptions({
    queryKey: [...EVENTS_KEY, "page", params],
    queryFn: () => listEventsApi(params),
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
  });

export const useGetEvent = (id: string) =>
  queryOptions({
    queryKey: [...EVENTS_KEY, id],
    queryFn: () => getEventApi(id),
    enabled: !!id,
    staleTime: 15 * 1000,
  });

const useInvalidateEvents = () => {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
    queryClient.invalidateQueries({ queryKey: LOANS_KEY });
  };
};

export const useCreateEvent = () => {
  const onSuccess = useInvalidateEvents();
  return useMutation({ mutationFn: createEventApi, mutationKey: ["create-event"], onSuccess });
};

export const useUpdateEvent = () => {
  const onSuccess = useInvalidateEvents();
  return useMutation({ mutationFn: updateEventApi, mutationKey: ["update-event"], onSuccess });
};

export const useCloseEvent = () => {
  const onSuccess = useInvalidateEvents();
  return useMutation({ mutationFn: closeEventApi, mutationKey: ["close-event"], onSuccess });
};

export const useSetEventBorrower = () => {
  const onSuccess = useInvalidateEvents();
  return useMutation({ mutationFn: setEventBorrowerApi, mutationKey: ["event-borrower"], onSuccess });
};
