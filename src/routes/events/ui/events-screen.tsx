import { useEventsViewModel } from "../model/events-view-model";
import EventsView from "./events-view";

/** Route entry: connects the view model to the view. */
export default function EventsScreen() {
  const vm = useEventsViewModel();
  return <EventsView {...vm} />;
}
