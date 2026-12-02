import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { UserData, canViewActivityLogs, canViewViolations } from "../utils/usersData/userData";
import logo from "../assets/newAclcLogo.webp";
import { CiLogout, CiUser } from "react-icons/ci";
import { GiArchiveRegister } from "react-icons/gi";
import {
  MdHistory,
  MdDashboardCustomize,
  MdMeetingRoom,
  MdReportProblem,
  MdGavel,
  MdAssessment,
  MdSettings,
  MdEvent,
  MdInventory,
  MdNotifications,
} from "react-icons/md";
import { BsClipboardCheck, BsPersonBadge } from "react-icons/bs";
import { FaWifi } from "react-icons/fa";
import { useState, useEffect } from "react";
import SidebarSkeletonLoader from "./SidebarSkeletonLoader";
import { useActiveBorrowCount } from "../hooks/useActiveBorrowCount";
import { useOpenAnomalyCount } from "../hooks/useOpenAnomalyCount";
import { useViolationCount } from "../hooks/useViolationCount";
import { useUnreadNotificationCount } from "../hooks/useUnreadNotificationCount";
import { useLogoutUser } from "../hooks/authHooks";
import type { IconType } from "react-icons";
import { Loader2, Menu, X } from "lucide-react";

/*
 * Two layouts, by width:
 *  - below lg (phones, tablets): a top bar in the page flow plus a slide-in drawer, so nothing overlaps content.
 *  - lg and up: a 68px icon rail that expands to 260px on hover and collapses as soon as the pointer leaves.
 *    Keyboard focus (:focus-visible) also opens it; a mouse click does not, so a clicked link cannot hold it open. The page slides over to make room, so nothing is hidden behind it.
 * The page offset lives in home-view.tsx: it follows the rail through CSS :has() on [data-rail], no React state.
 */

type NavLink = {
  label: string;
  link: string;
  icon: IconType;
  badge?: number;
};

type NavSection = { label: string; links: NavLink[]; badgeTone: "orange" | "green" };

const BADGE_TONE = {
  orange: "bg-orange-500 shadow-orange-500/30",
  green: "bg-emerald-500 shadow-emerald-500/30",
} as const;

const badgeText = (n: number) => (n > 99 ? "99+" : String(n));

// In the rail, labels and pills show only while the rail is hovered or holds keyboard focus.
const RAIL_SHOW = "opacity-0 group-hover/rail:opacity-100 group-has-[:focus-visible]/rail:opacity-100";

function NavItem({ item, tone, variant, onNavigate }: {
  item: NavLink;
  tone: NavSection["badgeTone"];
  variant: "rail" | "drawer";
  onNavigate?: () => void;
}) {
  const isRail = variant === "rail";
  const hasBadge = item.badge !== undefined && item.badge > 0;
  const base = `group/item relative flex items-center gap-3 rounded-lg px-1.5 font-medium text-[13px] tracking-wide text-slate-600 transition-colors duration-200 hover:bg-slate-100 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
    isRail ? "py-1.5 [@media(max-height:760px)]:py-1" : "py-2"
  }`;
  // The left bar marks the current page even when the rail is collapsed to icons.
  const active =
    "active !bg-blue-600 !text-white shadow-sm shadow-blue-600/30 before:absolute before:-left-2 before:top-1/2 before:-translate-y-1/2 before:h-5 before:w-1 before:rounded-r-full before:bg-blue-600";

  return (
    <li>
      <Link
        to={item.link}
        onClick={onNavigate}
        title={isRail ? item.label : undefined}
        className={base}
        activeProps={{ className: `${base} ${active}`, "aria-current": "page" }}
      >
        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 group-hover/item:bg-blue-50 [.active_&]:!bg-white/20">
          <item.icon className="text-[16px] text-slate-500 group-hover/item:text-blue-600 [.active_&]:!text-white" />
          {hasBadge && isRail && (
            <span
              aria-hidden
              className={`absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[9px] font-bold text-white ring-2 ring-white shadow-md ${BADGE_TONE[tone]} group-hover/rail:hidden group-has-[:focus-visible]/rail:hidden`}
            >
              {badgeText(item.badge!)}
            </span>
          )}
        </span>
        <span className={`flex-1 truncate whitespace-nowrap ${isRail ? `transition-opacity duration-300 ${RAIL_SHOW}` : ""}`}>{item.label}</span>
        {hasBadge && (
          <span
            className={`ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm ${BADGE_TONE[tone]} ${
              isRail ? "hidden group-hover/rail:inline-flex group-has-[:focus-visible]/rail:inline-flex" : ""
            }`}
          >
            {badgeText(item.badge!)}
            <span className="sr-only"> open</span>
          </span>
        )}
      </Link>
    </li>
  );
}

function SectionLabel({ label, first, variant }: { label: string; first: boolean; variant: "rail" | "drawer" }) {
  if (variant === "drawer") {
    return (
      <li className={`px-2.5 pb-1 ${first ? "pt-1" : "pt-4"}`}>
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</span>
      </li>
    );
  }
  return (
    <li className={`relative flex items-end px-2 pb-1 ${first ? "h-6" : "h-8 [@media(max-height:760px)]:h-6 [@media(max-height:640px)]:h-4"}`}>
      {!first && (
        <span
          aria-hidden
          className="absolute bottom-2.5 left-1.5 h-px w-7 bg-slate-200 transition-opacity duration-200 group-hover/rail:opacity-0 group-has-[:focus-visible]/rail:opacity-0"
        />
      )}
      <span className={`whitespace-nowrap text-[10px] font-bold uppercase tracking-widest text-slate-400 transition-opacity duration-300 ${RAIL_SHOW}`}>
        {label}
      </span>
    </li>
  );
}

function NavList({ sections, variant, onNavigate }: { sections: NavSection[]; variant: "rail" | "drawer"; onNavigate?: () => void }) {
  return (
    <ul className={`flex flex-col ${variant === "rail" ? "gap-1 [@media(max-height:680px)]:gap-0.5" : "gap-0.5"}`}>
      {sections.map((section, i) => (
        <SectionGroup key={section.label} section={section} first={i === 0} variant={variant} onNavigate={onNavigate} />
      ))}
    </ul>
  );
}

function SectionGroup({ section, first, variant, onNavigate }: { section: NavSection; first: boolean; variant: "rail" | "drawer"; onNavigate?: () => void }) {
  return (
    <>
      <SectionLabel label={section.label} first={first} variant={variant} />
      {section.links.map((item) => (
        <NavItem key={item.link} item={item} tone={section.badgeTone} variant={variant} onNavigate={onNavigate} />
      ))}
    </>
  );
}

function SignOutButton({ onClick, disabled, variant }: { onClick: () => void; disabled: boolean; variant: "rail" | "drawer" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={variant === "rail" ? "Sign out" : undefined}
      className="flex w-full items-center gap-3 rounded-lg px-1.5 py-1.5 text-[13px] font-medium tracking-wide text-red-500 transition-colors duration-200 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40 disabled:opacity-50"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-red-50">
        <CiLogout className="text-[16px] text-red-500" />
      </span>
      <span className={`whitespace-nowrap ${variant === "rail" ? `transition-opacity duration-300 ${RAIL_SHOW}` : ""}`}>Sign out</span>
    </button>
  );
}

function Brand({ showText }: { showText: string }) {
  return (
    <>
      <img src={logo} alt="ACLC College of Mandaue" className="h-10 w-10 shrink-0 rounded-full ring-1 ring-slate-200" />
      <div className={`min-w-0 whitespace-nowrap ${showText}`}>
        <p className="text-sm font-bold uppercase leading-tight tracking-widest text-blue-600">ACLC</p>
        <p className="text-[11px] font-medium leading-tight text-slate-400">College of Mandaue</p>
      </div>
    </>
  );
}

export default function Sidebar() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSidebarLoading, setIsSidebarLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const { mutate, isPending } = useLogoutUser();
  const activeBorrowCount = useActiveBorrowCount();
  const openAnomalyCount = useOpenAnomalyCount();
  const violationCount = useViolationCount();
  const unreadNotificationCount = useUnreadNotificationCount();
  // GET /violations is admin and tech staff only, so other roles (e.g. custodians) do not see the page.
  const { role } = UserData();
  // Admins and tech staff resolve violations; custodians view them read-only.
  const canSeeViolations = canViewViolations(role);
  // GET /audit-log is admin only.
  const canSeeActivityLogs = canViewActivityLogs(role);

  const sections: NavSection[] = [
    {
      label: "Main",
      badgeTone: "orange",
      links: [
        { label: "Dashboard", link: "/home/dashboard", icon: MdDashboardCustomize },
        { label: "Assets", link: "/home/inventory-list", icon: GiArchiveRegister },
      ],
    },
    {
      label: "Operations",
      badgeTone: "green",
      links: [
        { label: "Loans", link: "/home/loans", icon: BsClipboardCheck, badge: activeBorrowCount },
        { label: "Anomalies", link: "/home/anomalies", icon: MdReportProblem, badge: openAnomalyCount },
        ...(canSeeViolations ? [{ label: "Violations", link: "/home/violations", icon: MdGavel, badge: violationCount }] : []),
        { label: "Counter", link: "/home/rfid-controller", icon: FaWifi },
        { label: "Events", link: "/home/events", icon: MdEvent },
        { label: "Audits", link: "/home/audits", icon: MdInventory },
      ],
    },
    {
      label: "Administration",
      badgeTone: "orange",
      links: [
        { label: "People", link: "/home/user-management", icon: CiUser },
        { label: "Auth cards", link: "/home/auth-cards", icon: BsPersonBadge },
        { label: "Rooms & stations", link: "/home/rooms", icon: MdMeetingRoom },
        { label: "Reports", link: "/home/reports", icon: MdAssessment },
        ...(canSeeActivityLogs ? [{ label: "Activity logs", link: "/home/activity-logs", icon: MdHistory }] : []),
      ],
    },
    {
      label: "System",
      badgeTone: "orange",
      links: [
        { label: "Notifications", link: "/home/notifications", icon: MdNotifications, badge: unreadNotificationCount },
        { label: "Settings", link: "/home/settings", icon: MdSettings },
      ],
    },
  ];

  // The top bar names the current page, matching nested routes such as /home/loans/{id}.
  const currentPage = sections.flatMap((s) => s.links).find((l) => pathname === l.link || pathname.startsWith(`${l.link}/`));

  const closeDrawer = () => setIsDrawerOpen(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSidebarLoading(false), 1000);
    return () => clearTimeout(timer);
  }, []);

  // While the drawer is open: Escape closes it, the page behind does not scroll,
  // and widening the window to the rail layout closes it.
  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsDrawerOpen(false);
    const wide = window.matchMedia("(min-width: 1024px)");
    const onWide = (e: MediaQueryListEvent) => e.matches && setIsDrawerOpen(false);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [isDrawerOpen]);

  // Sign out right away; the overlay stays up for at least a moment so it does not just flash.
  const logoutUser = () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    const minimumShown = new Promise((resolve) => setTimeout(resolve, 800));
    mutate(undefined, {
      // The token is cleared either way, so leave for the login page even when the server call fails.
      onSettled: (_data, err) => {
        if (err) console.error(err.message);
        void minimumShown.then(() => navigate({ to: "/" }));
      },
    });
  };

  return (
    <>
      {/* Phones and tablets: a top bar in the page flow, so it never covers a page header */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-3 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          aria-label="Open menu"
          aria-expanded={isDrawerOpen}
          aria-controls="mobile-nav"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
        >
          <Menu className="h-5 w-5" />
        </button>
        <img src={logo} alt="" className="h-8 w-8 shrink-0 rounded-full ring-1 ring-slate-200" />
        <p className="min-w-0 truncate text-sm font-semibold text-slate-900">{currentPage?.label ?? "ACLC"}</p>
      </header>

      {/* Laptops and up: icon rail that expands on hover */}
      {isSidebarLoading ? (
        <SidebarSkeletonLoader sectionSizes={sections.map((section) => section.links.length)} />
      ) : (
        <aside
          aria-label="Sidebar"
          data-rail
          className="group/rail fixed inset-y-0 left-0 z-50 hidden w-[68px] flex-col overflow-hidden border-r border-slate-200 bg-white shadow-sm transition-[width] duration-300 animate-fadeIn hover:w-[260px] has-[:focus-visible]:w-[260px] lg:flex"
        >
          <div className="flex h-16 shrink-0 items-center gap-3 border-b border-slate-100 px-3">
            <Brand showText={`transition-opacity duration-300 ${RAIL_SHOW}`} />
          </div>

          <nav aria-label="Main" className="scrollbar-none min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-2">
            <NavList sections={sections} variant="rail" />
          </nav>

          <footer className="shrink-0 border-t border-slate-100 px-2 py-1.5">
            <SignOutButton onClick={logoutUser} disabled={isPending} variant="rail" />
          </footer>
        </aside>
      )}

      {/* Drawer (below lg) */}
      {isDrawerOpen && (
        <>
          <div className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-sm lg:hidden" onClick={closeDrawer} aria-hidden />
          <div
            id="mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-hidden border-r border-slate-200 bg-white shadow-xl animate-slideIn lg:hidden"
          >
            <div className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-100 px-3">
              <Brand showText="" />
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close menu"
                className="ml-auto flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                autoFocus
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Main" className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 py-3">
              <NavList sections={sections} variant="drawer" onNavigate={closeDrawer} />
            </nav>

            <footer className="shrink-0 border-t border-slate-100 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              <SignOutButton onClick={logoutUser} disabled={isPending} variant="drawer" />
            </footer>
          </div>
        </>
      )}

      {/* Sign-out screen */}
      {isLoggingOut && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white px-6 animate-fadeIn"
        >
          <img src={logo} alt="" className="h-12 w-12 rounded-full ring-1 ring-slate-200" />
          <p className="mt-6 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            Signing out…
          </p>
          <p className="mt-1.5 text-sm text-slate-500">You'll be taken back to the sign-in page.</p>
        </div>
      )}
    </>
  );
}
