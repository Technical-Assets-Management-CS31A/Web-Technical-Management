import { useQuery } from "@tanstack/react-query";
import { useViolations } from "./userHooks";
import { UserData, canResolvePenalties } from "../utils/usersData/userData";

/**
 * Sidebar badge: people with an active violation, i.e. students with any penalty or unpaid liability plus
 * frozen instructors. Shares the Violations page's GET /violations cache entry, and live overdue and warning
 * events refresh it. The endpoint is admin and tech staff only, so other roles get no badge.
 */
export const useViolationCount = () => {
  const { role } = UserData();
  const { data } = useQuery({ ...useViolations(canResolvePenalties(role)), retry: false });
  if (!data) return 0;
  return data.students.length + data.instructors.filter((i) => i.freezes.length > 0).length;
};
