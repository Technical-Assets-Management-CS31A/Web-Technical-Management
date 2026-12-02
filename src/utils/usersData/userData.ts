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
export const canManageAssets = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF" || role === "CUSTODIAN";
// Mark missing, change room and staff return on a loan: ADMIN and TECH_STAFF only, as the backend enforces.
export const canManageLoans = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
export const canResolvePenalties = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
export const canManageRooms = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Asset photos and damage liabilities: ADMIN and TECH_STAFF (custodians may only view the photo).
export const canEditAssetRecords = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Events (F5) and manual records: ADMIN and TECH_STAFF write; custodians read.
export const canManageEvents = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// "Start borrowing" / "Start return" arms the counter kiosk: counter staff, custodians included.
export const canStartEventKiosk = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF" || role === "CUSTODIAN";
// Inventory audits (F7): custodians run them; only ADMIN and TECH_STAFF sign off, import and change rosters.
export const canRunAudits = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF" || role === "CUSTODIAN";
export const canSignOffAudits = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
// Restoring deleted rooms and stations, and the end-of-project data deletion, are admin only.
export const isAdmin = (role: UserRole | "") => role === "ADMIN";
// FR-4.5: Technical Personnel "receive anomaly alerts, resolve violations"; admins can do everything.
export const canHandleAnomalies = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
export const canEditBusinessRules = (role: UserRole | "") => role === "ADMIN";
// FR-6.9: the start-of-term warning reset is an admin action.
// Settings → Guide (instruction manual) is for admins and tech staff.
export const canViewGuide = (role: UserRole | "") => role === "ADMIN" || role === "TECH_STAFF";
export const canResetTermWarnings = (role: UserRole | "") => role === "ADMIN";
