import { Navigate } from "@tanstack/react-router";
import { UserData, canViewActivityLogs } from "../../../utils/usersData/userData";
import { useActivityLogsViewModel } from "../model/activity-logs-view-model";
import ActivityLogsView from "./activity-logs-view";

/** Route entry: connects the view model to the view. */
export default function ActivityLogsScreen() {
  // GET /audit-log is admin only; other roles typing the URL go back to the dashboard.
  if (!canViewActivityLogs(UserData().role)) return <Navigate to="/home/dashboard" replace />;
  return <ActivityLogsContent />;
}

function ActivityLogsContent() {
  const vm = useActivityLogsViewModel();
  return <ActivityLogsView {...vm} />;
}
