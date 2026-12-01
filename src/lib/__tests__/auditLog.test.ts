import { describe, expect, it } from "vitest";
import type { AuditLogEntryDto, StationDto, UserDto } from "../../@types/types";
import { SYSTEM_ACTOR, UNKNOWN_ACTOR, toAuditEntries } from "../auditLog";

const row = (overrides: Partial<AuditLogEntryDto> = {}): AuditLogEntryDto => ({
  id: 42,
  actorUserId: null,
  actorStationId: null,
  action: "FREEZE_LIFTED",
  entityType: "approval_freeze",
  entityId: "f1",
  before: null,
  after: { reason: "Paid" },
  ipAddress: null,
  createdAt: "2026-12-01T00:00:00Z",
  ...overrides,
});

const admin = { id: "u1", firstName: "Ana", lastName: "Reyes", role: "ADMIN" } as UserDto;
const kiosk = { id: "s1", stationCode: "KIOSK-01" } as StationDto;

describe("toAuditEntries", () => {
  it("turns the numeric id into a string for the details URL", () => {
    expect(toAuditEntries([row()], [], [])[0].id).toBe("42");
  });

  it("resolves the actor from actorUserId, actorStationId, or neither", () => {
    const [user, station, system, gone] = toAuditEntries(
      [row({ actorUserId: "u1" }), row({ actorStationId: "s1" }), row(), row({ actorUserId: "deleted" })],
      [admin],
      [kiosk],
    );
    expect(user.actor).toEqual({ id: "u1", fullName: "Ana Reyes", role: "ADMIN", kind: "user" });
    expect(station.actor).toMatchObject({ fullName: "KIOSK-01", kind: "station" });
    expect(system.actor).toMatchObject({ fullName: SYSTEM_ACTOR, kind: "system" });
    expect(gone.actor).toMatchObject({ id: "deleted", fullName: UNKNOWN_ACTOR, role: null });
  });
});
