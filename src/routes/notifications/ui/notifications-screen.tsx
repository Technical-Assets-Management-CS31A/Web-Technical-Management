import { useNotificationsViewModel } from "../model/notifications-view-model";
import NotificationsView from "./notifications-view";

/** Route entry: connects the view model to the view. */
export default function NotificationsScreen() {
  const vm = useNotificationsViewModel();
  return <NotificationsView {...vm} />;
}
