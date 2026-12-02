import { Navigate } from "@tanstack/react-router";
import { UserData, canViewActivityLogs } from "../../../utils/usersData/userData";
import { useActivityLogDetailViewModel } from "../model/activity-log-detail-view-model";
import ActivityLogDetailView from "./activity-log-detail-view";

/** Route entry: connects the view model to the view. */
export default function ActivityLogDetailScreen() {
  // GET /audit-log is admin only; other roles typing the URL go back to the dashboard.
  if (!canViewActivityLogs(UserData().role)) return <Navigate to="/home/dashboard" replace />;
  return <ActivityLogDetailContent />;
}

function ActivityLogDetailContent() {
  const vm = useActivityLogDetailViewModel();
  return <ActivityLogDetailView {...vm} />;
}
