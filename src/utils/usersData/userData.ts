import { useSuspenseQuery } from "@tanstack/react-query";
import { useLoggedInUser } from "../../hooks/userHooks";
import type { UserDto, UserRole } from "../../@types/types";
import { USER_ROLES } from "../../components/form/accountForm";

type TSignedInUser = Pick<UserDto, "id" | "employeeNo" | "firstName" | "lastName" | "email" | "role" | "status" | "isEventCoordinator">;

const EMPTY_USER: TSignedInUser = {
    id: "",
    employeeNo: "",
    firstName: "",
    lastName: "",
    email: "",
    role: "" as UserRole,
    status: "ACTIVE",
    isEventCoordinator: false,
};

export const UserData = (): TSignedInUser => {
    const { data } = useSuspenseQuery(useLoggedInUser());
    if (!data) console.log("User not found");
    return data ?? EMPTY_USER;
};

// Only users-table accounts sign in to the web; students are roster records with no login.
export const isAccountRole = (role: unknown): role is UserRole => USER_ROLES.includes(role as UserRole);

// Who may manage what on the People, Assets and Rooms screens.
export const canManageAccounts = (role: UserRole | "") => role === "ADMIN";
// Add card at the kiosk: the same roles as POST /auth-cards on the backend.
export const canEnrollCards = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Only active instructors and event coordinators can hold an authorization card.
export const canHoldCard = (user: Pick<UserDto, "role" | "isEventCoordinator" | "status" | "deletedAt">) =>
    (user.role === "INSTRUCTOR" || user.isEventCoordinator) && user.status === "ACTIVE" && !user.deletedAt;
export const canManageRoster = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Custodians are read-only on the web: they view and export assets and print QR labels, but do not change them.
export const canManageAssets = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Asset categories (Settings → Inventory): the same roles as POST/PUT/DELETE /asset-categories.
export const canManageCategories = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Mark missing, change room and staff return on a loan: ADMIN and TECH_STAFF only, as the backend enforces.
export const canManageLoans = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
export const canResolvePenalties = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Violations page: custodians see it read-only (student standing from GET /students; GET /violations stays staff only).
export const canViewViolations = (role: UserRole | "") => canResolvePenalties(role) || role === "CUSTODIAN";
export const canManageRooms = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Asset photos and damage liabilities: ADMIN and TECH_STAFF (custodians may only view the photo).
export const canEditAssetRecords = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Events (F5) and manual records: ADMIN and TECH_STAFF write; custodians read.
export const canManageEvents = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// "Start borrowing" / "Start return" arms the counter kiosk. Custodians are read-only on the web, so not them.
export const canStartEventKiosk = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Inventory audits (F7): the backend lets custodians run them, but custodians are read-only on the web,
// so only ADMIN and TECH_STAFF start, scan and complete; they also sign off, import and change rosters.
export const canRunAudits = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
export const canSignOffAudits = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Restoring deleted rooms and stations, and the end-of-project data deletion, are admin only.
export const isAdmin = (role: UserRole | "") => role === "ADMIN";
// Staff accounts list (People → Accounts): GET /users is ADMIN and TECH_STAFF only.
export const canViewAccounts = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Activity logs: GET /audit-log is ADMIN only.
export const canViewActivityLogs = (role: UserRole | "") => role === "ADMIN";
// FR-4.5: Technical Personnel "receive anomaly alerts, resolve violations"; admins can do everything.
export const canHandleAnomalies = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
export const canEditBusinessRules = (role: UserRole | "") => role === "ADMIN";
// FR-6.9: the start-of-term warning reset is an admin action.
// Settings → Guide (instruction manual) is for admins and tech staff.
export const canViewGuide = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
export const canResetTermWarnings = (role: UserRole | "") => role === "ADMIN";
