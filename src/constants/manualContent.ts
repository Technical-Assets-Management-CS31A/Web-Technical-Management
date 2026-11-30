import type { UserRole } from "../@types/types";

// Instruction manual shown in Settings → Guide (UserGuide.tsx). One entry per signed-in page.
// A section with `roles` is marked "For <roles>"; for other roles it shows a lock instead of being hidden,
// so people know who to ask.

export type ManualSection = {
  heading: string;
  steps: string[];
  roles?: UserRole[];
};

export type ManualPage = {
  id: string;
  title: string;
  summary: string;
  sections: ManualSection[];
  tips?: string[];
};

export const ROLE_LABEL: Record<UserRole, string> = {
  ADMIN: "Admins",
  TECH_STAFF: "Tech staff",
  CUSTODIAN: "Custodians",
  INSTRUCTOR: "Instructors",
};

const STAFF: UserRole[] = ["ADMIN", "TECH_STAFF"];
const ASSET_STAFF: UserRole[] = ["ADMIN", "TECH_STAFF", "CUSTODIAN"];

export const GETTING_STARTED_ID = "getting-started";

export const MANUAL_PAGES: ManualPage[] = [
  {
    id: GETTING_STARTED_ID,
    title: "Getting started",
    summary:
      "TAMS tracks the school's technical assets: who borrowed what, where it is now, and what happens when something goes wrong. Borrowing and returning happen at the counter kiosk; this web app is where staff watch, manage and resolve.",
    sections: [
      {
        heading: "Find your way around",
        steps: [
          "Use the sidebar on the left. On a laptop, hover over it to see the page names; on a phone, tap the menu button at the top.",
          "Main: Dashboard and Assets. Operations: Loans, Anomalies, Violations and the Counter. Administration: People, Auth cards, Rooms & stations, Reports and Activity logs.",
          "Settings (under System) holds your profile, your password, the theme, asset categories, this guide and, for admins, the business rules.",
        ],
      },
      {
        heading: "How a borrow works",
        steps: [
          "An instructor taps their authorization card at the counter kiosk.",
          "The student scans their fingerprint, then taps each item's RFID tag on the kiosk.",
          "The counter webcam takes a checkout photo, and the instructor approves the borrow on the mobile app.",
          "The student carries the items to the class room and taps them at that room's station. This verifies they arrived.",
          "When the class ends, the items are returned by tapping them at the kiosk again.",
        ],
      },
      {
        heading: "When something goes wrong",
        steps: [
          "Wrong-room taps, unknown tags and late arrivals become Anomalies.",
          "Late arrivals, overdue or missing items create penalties on the Violations page.",
          "Every staff action is written to the Activity logs with who did it and why.",
        ],
      },
      {
        heading: "Use this guide",
        steps: [
          "Pick a page from the topic list to read how to use it.",
          "Use the search box to find a task, such as \"print QR\" or \"enroll\".",
          "Come back any time from Settings → Guide in the sidebar.",
        ],
      },
    ],
  },
  {
    id: "dashboard",
    title: "Dashboard",
    summary: "The live view of every borrowable asset, updated as kiosks and room stations report in.",
    sections: [
      {
        heading: "Read the summary",
        steps: [
          "The cards at the top count assets by state: in storage, out on loan, overdue and needing attention.",
          "Checkout activity shows how many loans started on each of the last 7 days.",
        ],
      },
      {
        heading: "Follow the live status board",
        steps: [
          "At Counter: checkouts happening at the kiosk right now.",
          "In Transit: items on their way to a room, with the time left to tap in at the destination station.",
          "Verified in Room: items that arrived and were tapped in.",
          "Anomaly and Overdue: items that need someone to look at them. Click one to open its loan.",
        ],
      },
      {
        heading: "Check the rooms",
        steps: [
          "Each lab room card shows the current class, the items verified there and the time left until they are due.",
          "Station health lists each RFID station's last heartbeat. A station that stops reporting cannot verify arrivals.",
        ],
      },
    ],
    tips: ["The page updates on its own; you don't need to refresh it."],
  },
  {
    id: "assets",
    title: "Assets",
    summary: "Every borrowable and fixed asset, with its RFID tag, home room and live status.",
    sections: [
      {
        heading: "Find an asset",
        steps: [
          "Type in the search box to match a name, asset code, serial number or tag UID.",
          "Click a category chip, or use the room, Filters and sort menus to narrow the list.",
          "Show deleted adds archived assets to the list.",
          "Click a row to open the asset's details and history.",
        ],
      },
      {
        heading: "Register a new asset",
        roles: ASSET_STAFF,
        steps: [
          "Click New asset and fill in the details: code, name, category, type, home room and condition. Then click Next: RFID tag.",
          "Stick the RFID tag on the item. The counter kiosk switches to tag scan mode: tap the tag there, or use a desk reader, or type the UID.",
          "Click Register & attach tag. Fixed assets can be registered without a tag and tagged later.",
          "Print the QR label and stick it on the item. Use Register another asset to keep the same category, type and room for the next one.",
        ],
      },
      {
        heading: "Edit an asset or change its tag",
        roles: ASSET_STAFF,
        steps: [
          "Open the asset and click Edit.",
          "To replace the tag, click Scan on kiosk and tap the new tag on the counter kiosk within 90 seconds. Then click Save changes.",
          "If the kiosk says the tag is already in use, tap a different tag; it keeps waiting.",
        ],
      },
      {
        heading: "Import, export and print QR labels",
        steps: [
          "Open the … menu next to New asset.",
          "Import assets reads a CSV or Excel file. Export assets downloads the assets matching the current filters.",
          "Print QR labels opens a picker: tick assets one by one, or use Select all after filtering, then click Print or Download PDF. One sheet holds up to 200 labels.",
        ],
      },
      {
        heading: "Delete or restore",
        roles: ASSET_STAFF,
        steps: [
          "Click Delete on a row to archive the asset. Its history is kept.",
          "Turn on Show deleted to find it again. Admins can restore it.",
        ],
      },
    ],
    tips: [
      "Status (In storage, On loan, In transit) is set by the system. Staff only set Maintenance and Retired.",
      "Borrowable assets need an RFID tag; the kiosk cannot check them out without one.",
    ],
  },
  {
    id: "asset-detail",
    title: "Asset details",
    summary: "One asset's record: details, current location, QR label and its full history.",
    sections: [
      {
        heading: "Read the record",
        steps: [
          "The top shows the asset's code, status, condition, tag UID and home and current room.",
          "History lists every checkout, room verification, late arrival warning, return and status change, with checkout photos.",
          "Use the history filter to show one kind of event.",
        ],
      },
      {
        heading: "Print the QR label",
        steps: ["Click Print QR label. A single large label opens in the print dialog."],
      },
      {
        heading: "Change status, edit or delete",
        roles: ASSET_STAFF,
        steps: [
          "Set Maintenance while an item is being repaired, and Retired when it leaves service. The kiosk refuses both.",
          "Click Edit to change details or the RFID tag.",
        ],
      },
    ],
  },
  {
    id: "loans",
    title: "Loans",
    summary: "Active and past loans from the kiosk. Loans start and end only at the kiosk, so this list is for watching and following up.",
    sections: [
      {
        heading: "Find a loan",
        steps: [
          "Search by asset, loan number, student or room.",
          "Use the status and room filters to focus on active, overdue or returned loans.",
          "The Due / Returned column shows the time left, or how long a loan is overdue.",
        ],
      },
      {
        heading: "Open a loan",
        steps: ["Click a row to see the checkout photo, class length, due time, destination room and the approval ledger."],
      },
    ],
    tips: ["Instructors see only the loans they approved."],
  },
  {
    id: "loan-detail",
    title: "Loan details",
    summary: "Everything about one loan, and the follow-up actions staff can take.",
    sections: [
      {
        heading: "Review the loan",
        steps: [
          "Check the checkout photo taken by the counter webcam against the borrower.",
          "The approval ledger shows who approved the borrow, and when.",
        ],
      },
      {
        heading: "Change the destination room",
        roles: STAFF,
        steps: ["Use Change room when the class moved, so the right room's station can verify the items."],
      },
      {
        heading: "Mark an asset missing",
        roles: STAFF,
        steps: [
          "Click Mark asset missing and describe where it was last seen and what was checked.",
          "Enter a liability amount, or leave it blank to charge the asset's replacement cost.",
          "This places a profile hold and a liability on the borrower and freezes the approving instructor.",
        ],
      },
      {
        heading: "Record a settlement",
        roles: STAFF,
        steps: [
          "When the borrower pays or returns the item, click Record settlement.",
          "The hold and the freeze stay until the liability is settled.",
        ],
      },
    ],
  },
  {
    id: "anomalies",
    title: "Anomalies",
    summary: "Problems raised by the room stations: wrong-room taps, unknown tags and late arrivals.",
    sections: [
      {
        heading: "Know the types",
        steps: [
          "Wrong room: an item was tapped at a station other than its destination room.",
          "Unknown card: a tag was tapped at a room station with no active loan.",
          "Late arrival: the transit window ran out before the item was tapped in at its room.",
        ],
      },
      {
        heading: "Work the queue",
        roles: STAFF,
        steps: [
          "Click Acknowledge when you start looking into one, so others know it is taken.",
          "Go and check, then click Resolve and write what you found and what was done (at least 3 characters).",
          "The note and your name are stored, and the anomaly moves to Resolved.",
        ],
      },
      {
        heading: "Look back",
        steps: ["Switch to Resolved to see past anomalies and their notes. Filter by type or search by asset, loan, room or station."],
      },
    ],
    tips: ["The sidebar badge counts open anomalies."],
  },
  {
    id: "violations",
    title: "Violations",
    summary: "Late arrival warnings, non-compliance marks, profile holds and approval freezes. Penalties are issued automatically; staff resolve them here.",
    sections: [
      {
        heading: "Review students",
        steps: [
          "Search by name, student number or section.",
          "Click Show penalties on a student to see their warnings, marks and holds.",
          "Show cleared lists the penalties already resolved.",
        ],
      },
      {
        heading: "Clear a penalty or lift a hold",
        roles: STAFF,
        steps: [
          "Open the student's penalties and choose the one to clear.",
          "Give a reason. It is saved to the activity log with your name.",
          "A hold from a missing item stays until its liability is settled on the loan.",
        ],
      },
      {
        heading: "Unfreeze an instructor",
        roles: STAFF,
        steps: ["Switch to Instructors. A frozen instructor cannot approve borrows on mobile. Click Lift freeze and give a reason."],
      },
      {
        heading: "Start a new term",
        roles: ["ADMIN"],
        steps: [
          "Click Reset term warnings and confirm.",
          "Every active late arrival warning is cleared. Marks, holds, liabilities and freezes are kept.",
        ],
      },
    ],
  },
  {
    id: "counter",
    title: "Counter",
    summary: "Follows the kiosk checkout at this counter, step by step.",
    sections: [
      {
        heading: "Watch a checkout",
        steps: [
          "A session appears when an instructor taps their card at the kiosk.",
          "Each step shows as it passes: card, fingerprint, item tags, photo and the instructor's approval on mobile.",
          "If any step fails, the borrow is denied and the reason is shown.",
        ],
      },
      {
        heading: "Set up the counter computer",
        steps: [
          "Click Open counter webcam on the computer with the camera. It takes the checkout photo automatically at the photo step.",
          "Click Open kiosk confirmation for the screen the borrower faces.",
        ],
      },
    ],
  },
  {
    id: "people",
    title: "People",
    summary: "Staff and instructor accounts, and the student roster. Students have no login; they prove who they are by fingerprint at the kiosk.",
    sections: [
      {
        heading: "Find someone",
        steps: [
          "Switch between Accounts and Students.",
          "Search by name, email, employee number or role. Click a row for details, RFID cards and approval freezes.",
        ],
      },
      {
        heading: "Add or change an account",
        roles: ["ADMIN"],
        steps: [
          "Click New account and choose the role: Admin, Tech staff, Custodian or Instructor.",
          "Tick Event coordinator for staff who may unlock event batch mode at the kiosk.",
          "Set an account inactive to stop sign-in without deleting it. Deleted accounts can be restored from Show deleted.",
        ],
      },
      {
        heading: "Manage the student roster",
        roles: STAFF,
        steps: [
          "Click Add student, or Import roster from a CSV (use Download template for the right columns).",
          "Click Enroll on a student, then the student scans their finger at the kiosk. A student who is not enrolled cannot borrow.",
        ],
      },
      {
        heading: "Give an instructor a card",
        roles: STAFF,
        steps: ["Open the instructor and click Add card, then tap the new card on the counter kiosk within 90 seconds."],
      },
    ],
  },
  {
    id: "auth-cards",
    title: "Auth cards",
    summary: "RFID cards for instructors and event coordinators. They tap their card at the kiosk to authorize a student's checkout.",
    sections: [
      {
        heading: "Check who has a card",
        steps: [
          "The summary shows active, lost and revoked cards, and instructors without a card (they cannot authorize checkouts).",
          "Search by card UID, instructor or employee number.",
        ],
      },
      {
        heading: "Register a card",
        roles: STAFF,
        steps: [
          "Use Add card and tap the new card on the counter kiosk.",
          "Admins can also type a UID with Register card.",
        ],
      },
      {
        heading: "Lost, found or revoked",
        roles: ["ADMIN"],
        steps: [
          "Click Mark lost when a card goes missing, and Mark found to reactivate it.",
          "Revoke a card to disable it permanently.",
        ],
      },
    ],
  },
  {
    id: "rooms",
    title: "Rooms & stations",
    summary: "Classrooms and storage rooms, and the RFID stations in them. Items are verified when tapped at the destination room's station.",
    sections: [
      {
        heading: "Look at a room",
        steps: [
          "Select a room to see its stations, the items verified there and the items in transit to it.",
          "Station health shows each station's last heartbeat, firmware and IP address. Offline stations need attention.",
        ],
      },
      {
        heading: "Add rooms and stations",
        roles: STAFF,
        steps: [
          "Click Add room and choose whether it is a storage room (counter and asset homes) or a classroom.",
          "Add a station to a room. A room without a station cannot verify borrowed items.",
        ],
      },
    ],
  },
  {
    id: "reports",
    title: "Reports",
    summary: "Figures for loans, penalties, kiosk sessions, stations, audits and events, computed live for the period you pick.",
    sections: [
      {
        heading: "Run a report",
        roles: ["ADMIN"],
        steps: [
          "Pick a report, then the period: a preset or a custom start and end date.",
          "Read the totals and the breakdowns, such as top destination rooms or marks by reason.",
          "The stations report is a live snapshot; the period does not apply to it.",
        ],
      },
    ],
  },
  {
    id: "activity-logs",
    title: "Activity logs",
    summary: "The audit log: every staff action, including each penalty cleared and the reason given.",
    sections: [
      {
        heading: "Find an action",
        steps: [
          "Search by actor, action or record, and filter by kind (for example Penalties resolved or Deleted / Retired).",
          "Click a row to see the full details, including what changed.",
        ],
      },
    ],
  },
  {
    id: "profile",
    title: "Settings",
    summary: "Your account, the look of the app and, for admins, the system-wide rules.",
    sections: [
      {
        heading: "Your account",
        steps: ["Update your personal information and change your password."],
      },
      {
        heading: "Appearance",
        steps: ["Choose Light, Dark or System. The choice is saved on this device."],
      },
      {
        heading: "Asset categories",
        roles: ASSET_STAFF,
        steps: ["Add or rename categories, and set whether each can be borrowed."],
      },
      {
        heading: "Business rules",
        roles: ["ADMIN"],
        steps: ["Set loan, kiosk and penalty rules. Changes apply to new kiosk sessions and loans, not to ones already running."],
      },
    ],
  },
];
