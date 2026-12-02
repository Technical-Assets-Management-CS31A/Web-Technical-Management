import { Navigate } from "@tanstack/react-router";
import { UserData, canViewViolations } from "../../../utils/usersData/userData";
import { useViolationsViewModel } from "../model/violations-view-model";
import ViolationsView from "./violations-view";

/** Route entry: connects the view model to the view. */
export default function ViolationsScreen() {
  // Admins and tech staff resolve; custodians get the read-only view. Other roles go back to the dashboard.
  if (!canViewViolations(UserData().role)) return <Navigate to="/home/dashboard" replace />;
  return <ViolationsContent />;
}

function ViolationsContent() {
  const vm = useViolationsViewModel();
  return <ViolationsView {...vm} />;
}
