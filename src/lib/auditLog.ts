import type { AuditLogEntry, AuditLogEntryDto, StationDto, UserDto } from "../@types/types";
import { fullName } from "./utils";

// GET /audit-log sends only actorUserId / actorStationId, so the screens look the names up here.

export const SYSTEM_ACTOR = "System";
export const UNKNOWN_ACTOR = "Unknown user";

export const toAuditEntries = (
  rows: readonly AuditLogEntryDto[],
  users: readonly UserDto[],
  stations: readonly StationDto[],
): AuditLogEntry[] => {
  const userById = new Map(users.map((u) => [u.id, u]));
  const stationById = new Map(stations.map((s) => [s.id, s]));
  return rows.map((row) => {
    const user = row.actorUserId ? userById.get(row.actorUserId) : undefined;
    const station = row.actorStationId ? stationById.get(row.actorStationId) : undefined;
    const actor: AuditLogEntry["actor"] = row.actorUserId
      ? { id: row.actorUserId, fullName: user ? fullName(user) : UNKNOWN_ACTOR, role: user?.role ?? null, kind: "user" }
      : row.actorStationId
        ? { id: row.actorStationId, fullName: station?.stationCode ?? "Station", role: null, kind: "station" }
        : { id: null, fullName: SYSTEM_ACTOR, role: null, kind: "system" };
    return { ...row, id: String(row.id), actor };
  });
};
