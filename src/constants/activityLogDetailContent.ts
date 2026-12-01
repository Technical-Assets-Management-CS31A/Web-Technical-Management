import type { AuditActor } from "../@types/types";
import type { ActionKind } from "../routes/activity-logs/model/activity-logs-view-model";

export const ACTIVITY_LOG_DETAIL_CONTENT = {
  loading: "Loading log entry",
  notFound: {
    title: "Log entry not found",
    description: "Only the latest 100 entries can be opened. This one may be older, or the link is wrong.",
  },
  backToLogs: "Activity logs",
  eyebrow: "Activity log",
  summary: (actor: string, record: string, when: string) => `${actor} · ${record} · ${when}`,
  kind: {
    create: "Created",
    update: "Updated",
    remove: "Removed",
    resolve: "Resolved",
    loan: "Loan",
    other: "Activity",
  } satisfies Record<ActionKind, string>,
  actorKind: {
    user: "User",
    station: "Kiosk or room station",
    system: "Automatic",
  } satisfies Record<AuditActor["kind"], string>,
  facts: {
    actor: "Performed by",
    when: "When",
    record: "Record",
  },
  sections: {
    reason: "Reason",
    changes: "Changes",
    details: "Details",
  },
  changeCount: (n: number) => `${n} field${n !== 1 ? "s" : ""} changed`,
  changeHeaders: ["Field", "Before", "After"],
  noChanges: "No fields changed. Actions like logins only record who did what, and when.",
  details: {
    logId: "Log ID",
    recordId: "Record ID",
    actorId: "Actor ID",
    ipAddress: "IP address",
  },
  none: "—",
} as const;
