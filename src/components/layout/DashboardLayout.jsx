// src/components/layout/DashboardLayout.jsx
import { useState, useEffect, useRef, useCallback } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ALERT_COLOR, ALERT_ICON, alertKey, alertLink, dismissAlert, undismissed } from "../../utils/alertState";
import API from "../../api";
import BranchSwitcher from "./BranchSwitcher";

/* ─── SVG Icon ─── */
const Icon = ({ d, size = 18, extra = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
    {extra && <path d={extra} />}
  </svg>
);

const ICONS = {
  dashboard:     { d: "M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", extra: "M9 22V12h6v10" },
  staff:         { d: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75" },
  patient:       { d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8" },
  appointment:   { d: "M8 6h13 M8 12h13 M8 18h13 M3 6h.01 M3 12h.01 M3 18h.01" },
  medicine:      { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" },
  lab:           { d: "M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v11 M5 14H3 M21 14h-2 M9 14h6" },
  prescription:  { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M16 13H8 M16 17H8 M10 9H8" },
  billing:       { d: "M12 1v22 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" },
  audit:         { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10 M9 12l2 2 4-4" },
  results:       { d: "M9 11l3 3L22 4 M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" },
  plus:          { d: "M12 5v14 M5 12h14" },
  equipment:     { d: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" },
  logout:        { d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9" },
  menu:          { d: "M3 12h18 M3 6h18 M3 18h18" },
  search:        { d: "M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0" },
  bell:          { d: "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9 M13.73 21a2 2 0 0 1-3.46 0" },
  chevDown:      { d: "M6 9l6 6 6-6" },
  stock:         { d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" },
  supplies:      { d: "M3 7h18v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z", extra: "M8 7V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v3" },
  settings:      { d: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" },
  user:          { d: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8" },
  mail:          { d: "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z M22 6l-10 7L2 6" },
  shield:        { d: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" },
  clock:         { d: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z M12 6v6l4 2" },
  guest:         { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8l2 2 M21 6l-2 2" },
  procedure:     { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M16 13H8 M16 17H8" },
  monthlyReport: { d: "M8 2v4 M16 2v4 M3 10h18 M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z M8 14h.01 M12 14h.01 M16 14h.01 M8 18h.01 M12 18h.01" },
  dealer:        { d: "M1 3h15v13H1z M16 8h4l3 3v5h-7V8z", extra: "M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" },
  generalItems:  { d: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z", extra: "M3 6h18 M16 10a4 4 0 0 1-8 0" },
  globe:         { d: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M2 12h20", extra: "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" },
  building:      { d: "M3 21h18 M6 21V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14", extra: "M9 9h1 M14 9h1 M9 13h1 M14 13h1 M9 17h1 M14 17h1" },
};

/* ─── Nav config ─── */
const NAV = {
  admin: {
    main: [
      { label: "Dashboard",       to: "/admin",               icon: "dashboard" },
      { label: "Branches",        to: "/admin/branches",      icon: "building" },
      { label: "Staff",           to: "/admin/staff",         icon: "staff" },
    ],
    catalog: [
      { label: "Doctors",         to: "/admin/doctors",       icon: "staff" },
      { label: "Receptionists",   to: "/admin/receptionists", icon: "patient" },
      { label: "Common Receptionists", to: "/admin/common-receptionists", icon: "patient" },
      { label: "Lab Technicians", to: "/admin/lab-techs",     icon: "lab" },
      { label: "Nurses",          to: "/admin/nurses",        icon: "patient" },
      { label: "Pharmacists",     to: "/admin/pharmacists",   icon: "medicine" },
      { label: "Common Pharmacists",   to: "/admin/common-pharmacists",   icon: "medicine" },
      { label: "Managers",        to: "/admin/managers",      icon: "user" },
      { label: "Guest Doctors",   to: "/admin/guest-doctors", icon: "guest" },
      { label: "Procedures",      to: "/admin/procedures",    icon: "procedure" },
      { label: "Visit & Nursing Tariffs", to: "/admin/nursing-tariffs", icon: "procedure" },
    ],
    website: [
      { label: "Website Management", to: "/admin/website",    icon: "globe" },
    ],
    help: [
      { label: "Lab Money",       to: "/admin/lab-money",     icon: "monthlyReport" },
      { label: "Audit Logs",      to: "/admin/audit",         icon: "audit" },
      { label: "Settings",        to: "/admin/settings",      icon: "settings" },
    ],
  },
  doctor: {
    main: [
      { label: "Dashboard",     to: "/doctor",               icon: "dashboard" },
      { label: "Appointments",  to: "/doctor/appointments",  icon: "appointment" },
      { label: "Consultations", to: "/doctor/consultations", icon: "prescription" },
      { label: "Observation",   to: "/doctor/observation",   icon: "clock" },
      { label: "In-Patients",   to: "/doctor/in-patients",   icon: "patient" },
    ],
    catalog: [
      { label: "Lab Requests",  to: "/doctor/lab-requests",  icon: "lab" },
      { label: "Prescriptions", to: "/doctor/prescriptions", icon: "medicine" },
    ],
    help: [],
  },
  receptionist: {
    main: [
      { label: "Dashboard",    to: "/reception",              icon: "dashboard" },
      { label: "Patients",     to: "/reception/patients",     icon: "patient" },
      { label: "Appointments", to: "/reception/appointments", icon: "appointment" },
      { label: "Prebookings",  to: "/reception/prebookings",  icon: "appointment" },
    ],
    catalog: [
      { label: "Billing",             to: "/reception/billing",             icon: "billing" },
      { label: "Pharmacy Bills",      to: "/reception/pharmacy-bills",      icon: "billing" },
      { label: "Patient Bills",       to: "/reception/stay-bills",          icon: "billing" },
      { label: "Advance Deposits",    to: "/reception/deposits",            icon: "billing" },
      { label: "Change Due",          to: "/reception/change-due",          icon: "billing" },
      { label: "Credit Accounts",     to: "/reception/credit",              icon: "billing" },
      { label: "Follow-up Reminders", to: "/reception/follow-up-reminders", icon: "appointment" },
    ],
    help: [],
  },
  pharmacist: {
    main: [
      { label: "Dashboard",     to: "/pharmacy",               icon: "dashboard" },
      { label: "Prescriptions", to: "/pharmacy/prescriptions", icon: "prescription" },
    ],
    // Sidebar sections, rendered top-to-bottom in exactly this order (see `sections` in SidebarInner).
    // To re-sort: move an item up/down inside its section, or move a whole { label, items } block.
    // Inside each section the pages used most often during the day come first.
    sections: [
      {
        label: "Stock & Inventory",
        items: [
          { label: "Stock Bills",      to: "/pharmacy/stock-bills",      icon: "billing" },
          { label: "Stock & Batches",  to: "/pharmacy/stock",            icon: "stock" },
          { label: "Medicines",        to: "/pharmacy/medicines",        icon: "medicine" },
          { label: "Supplies",         to: "/pharmacy/supplies",         icon: "supplies" },
          { label: "General Items",    to: "/pharmacy/general-items",    icon: "generalItems" },
          { label: "Stock Shortages",  to: "/pharmacy/shortages",        icon: "medicine" },
          { label: "Controlled Drugs", to: "/pharmacy/controlled-drugs", icon: "medicine" },
        ],
      },
      {
        label: "Billing & Payments",
        items: [
          { label: "Bills",           to: "/pharmacy/bills",           icon: "billing" },
          { label: "Treatment Bills", to: "/pharmacy/treatment-bills", icon: "billing" },
          { label: "Collect Payment", to: "/pharmacy/settlement",      icon: "billing" },
          { label: "Change Due",      to: "/pharmacy/change-due",      icon: "billing" },
          { label: "Credit Accounts", to: "/pharmacy/credit",          icon: "billing" },
          { label: "Late Entries",    to: "/pharmacy/late-entries",    icon: "clock" },
        ],
      },
      {
        label: "Stay & Discharge",
        items: [
          { label: "Stay Bills",           to: "/pharmacy/stay-bills",   icon: "billing" },
          { label: "Stay Service Charges", to: "/pharmacy/stay-charges", icon: "billing" },
          { label: "Discharges",           to: "/pharmacy/discharges",   icon: "billing" },
        ],
      },
      {
        label: "Reports & Checks",
        items: [
          { label: "Reconciliation", to: "/pharmacy/reconciliation", icon: "monthlyReport" },
          { label: "Monthly Report", to: "/pharmacy/monthly-report", icon: "monthlyReport" },
        ],
      },
    ],
  },
  labtechnician: {
    main: [
      { label: "Dashboard",    to: "/lab",           icon: "dashboard" },
      { label: "Lab Requests", to: "/lab/requests",  icon: "lab" },
      { label: "Walk-in Test", to: "/lab/walkin",    icon: "plus" },
      { label: "Lab Tests",    to: "/lab/tests",     icon: "results" },
      { label: "Test Panels",  to: "/lab/panels",    icon: "results" },
    ],
    catalog: [
      { label: "Bills",        to: "/lab/bills",     icon: "billing" },
    ],
    help: [],
  },
  nurse: {
    main: [
      { label: "Dashboard", to: "/nurse",          icon: "dashboard" },
      { label: "My Tasks",  to: "/nurse/tasks",    icon: "clock" },
      { label: "Patients",  to: "/nurse/patients", icon: "patient" },
    ],
    help: [],
  },
  manager: {
    main: [
      { label: "Dashboard",      to: "/manager",                icon: "dashboard" },
      { label: "Support Staff",  to: "/manager/support-staff",  icon: "staff" },
      { label: "Attendance",     to: "/manager/attendance",     icon: "appointment" },
    ],
    // Sidebar sections, rendered top-to-bottom in exactly this order (see `sections` in SidebarInner).
    // To re-sort: move an item up/down inside its section, or move a whole { label, items } block.
    // Inside each section the pages that need a manager's decision come first, set-up/reference pages last.
    sections: [
      {
        label: "HR & Staff",
        items: [
          { label: "Leave Requests",   to: "/manager/leaves",       icon: "clock" },
          { label: "Late Entries",     to: "/manager/late-entries", icon: "clock" },
          { label: "Salary",           to: "/manager/salary",       icon: "billing" },
        ],
      },
      {
        label: "Pharmacy & Stock",
        items: [
          { label: "Stock Approvals",  to: "/manager/stock-approvals",  icon: "stock" },
          { label: "Stock Shortages",  to: "/manager/shortages",        icon: "medicine" },
          { label: "Controlled Drugs", to: "/manager/controlled-drugs", icon: "medicine" },
          { label: "Dealers",          to: "/manager/dealers",          icon: "dealer" },
        ],
      },
      {
        label: "Billing & Approvals",
        items: [
          { label: "Refund Approvals",    to: "/manager/refunds",              icon: "billing" },
          { label: "Waiver Approvals",    to: "/manager/waiver-approvals",     icon: "billing" },
          { label: "Credit Approvals",    to: "/manager/credit-approvals",     icon: "billing" },
          { label: "Change Due",          to: "/manager/change-due",           icon: "billing" },
          { label: "Credit Accounts",     to: "/manager/credit",               icon: "billing" },
          { label: "Procedures",          to: "/manager/procedures",           icon: "procedure" },
          { label: "Billing Departments", to: "/manager/billing-departments",  icon: "building" },
        ],
      },
      {
        label: "Finance",
        items: [
          { label: "Bills Overview",   to: "/manager/bills",            icon: "monthlyReport" },
          { label: "Income",           to: "/manager/income",           icon: "billing" },
          { label: "Expenses",         to: "/manager/expenses",         icon: "billing" },
          { label: "Reconciliation",   to: "/manager/reconciliation",   icon: "monthlyReport" },
          { label: "Exception Report", to: "/manager/exception-report", icon: "audit" },
          { label: "Lab Money",        to: "/manager/lab-money",        icon: "monthlyReport" },
        ],
      },
      {
        label: "Website",
        items: [
          { label: "Website Management", to: "/manager/website", icon: "globe" },
        ],
      },
    ],
  },
};

const GROUP_LABELS = {
  admin:         { catalog: "Catalog",    reports: "",        help: "Help & settings" },
  doctor:        { catalog: "Clinical",   reports: "",        help: "" },
  receptionist:  { catalog: "Management", reports: "",        help: "" },
  pharmacist:    { catalog: "",           reports: "",        help: "" },   // pharmacist labels live in NAV.pharmacist.sections
  labtechnician: { catalog: "Operations", reports: "",        help: "" },
  nurse:         { catalog: "",           reports: "",        help: "" },
  manager:       { catalog: "",           reports: "",        help: "" },   // manager labels live in NAV.manager.sections
};
const WEBSITE_GROUP_LABEL = "Website";

const ROLE_META = {
  admin:         { label: "Administrator",  color: "#16A34A", ink: "#15803D", initials: "AD" },
  doctor:        { label: "Doctor",         color: "#3B82F6", ink: "#1D4ED8", initials: "DR" },
  receptionist:  { label: "Receptionist",   color: "#10B981", ink: "#047857", initials: "RC" },
  pharmacist:    { label: "Pharmacist",     color: "#8B5CF6", ink: "#6D28D9", initials: "PH" },
  labtechnician: { label: "Lab Technician", color: "#F59E0B", ink: "#B45309", initials: "LT" },
  nurse:         { label: "Nurse",          color: "#0EA5E9", ink: "#0369A1", initials: "NS" },
  manager:       { label: "Manager",        color: "#EA580C", ink: "#C2410C", initials: "MG" },
};

const SEARCH_PLACEHOLDER = {
  admin:         "Search staff, doctors…",
  doctor:        "Search patients, consultations…",
  receptionist:  "Search patients, appointments…",
  pharmacist:    "Search medicines, prescriptions…",
  labtechnician: "Search tests, requests…",
  nurse:         "Search patients…",
  manager:       "Search staff, expenses…",
};

/* ─── Notifications fetcher ───
   Each notification carries a `link` (the page it relates to) so that
   clicking it redirects to the exact place where the user can act on it. */
// Stage 2/2B/3 alerts (overdue tasks, abnormal vitals, blocked doses, overrides, controlled drugs, stock shortages)
// from the same endpoint the dashboards use. Each becomes one bell item that opens the place to act on it.
// Stage 9: identity, dismissal, links and icons live in utils/alertState.js. The id is the alert's stable key (never a list index),
// so a poll that reorders or re-fetches the list cannot make one alert look like another; dismissals are persisted per user.
async function fetchClinicalAlerts(role, user) {
  if (!alertLink(role, { type: "" })) return [];
  try {
    const res = await API.get("/clinical/alerts/");
    // Dismissed alerts are removed BEFORE the display cap, so a dismissed alert can never push a live one off the bell.
    return undismissed(res.data?.alerts ?? [], user).slice(0, 12).map((a) => ({
      id: `clin-${alertKey(a)}`,
      alertKey: alertKey(a),
      icon: ALERT_ICON[a.type] ?? "bell",
      color: ALERT_COLOR[a.severity] ?? "#F59E0B",
      title: a.message,
      time: new Date(a.at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
      link: alertLink(role, a),
    }));
  } catch {
    return [];
  }
}

async function fetchNotifications(role, user) {
  const clinical = await fetchClinicalAlerts(role, user);
  const others = await fetchOtherNotifications(role);
  return [...clinical, ...others];
}

async function fetchOtherNotifications(role) {
  try {
    if (role === "labtechnician") {
      const res = await API.get("/lab/dashboard/");
      const d   = res.data;
      const items = [];
      if (d.by_status?.REQUESTED       > 0) items.push({ id: "r1", icon: "lab",      color: "#F59E0B", title: `${d.by_status.REQUESTED} new lab request(s) awaiting`, time: "Now", link: "/lab/requests?status=REQUESTED" });
      if (d.by_status?.SAMPLE_COLLECTED > 0) items.push({ id: "r2", icon: "clock",    color: "#3B82F6", title: `${d.by_status.SAMPLE_COLLECTED} sample(s) ready to process`, time: "Now", link: "/lab/requests?status=SAMPLE_COLLECTED" });
      if (d.by_status?.PROCESSING       > 0) items.push({ id: "r3", icon: "clock",    color: "#7C3AED", title: `${d.by_status.PROCESSING} request(s) currently processing`, time: "Now", link: "/lab/requests?status=PROCESSING" });
      if (d.by_status?.COMPLETED        > 0) items.push({ id: "r4", icon: "results",  color: "#059669", title: `${d.by_status.COMPLETED} result(s) pending verification`, time: "Now", link: "/lab/requests?status=COMPLETED" });
      return items;
    }
    if (role === "receptionist") {
      const res = await API.get("/reception/bills/", { params: { payment_status: "PENDING", page_size: 5 } });
      const arr = Array.isArray(res.data) ? res.data : (res.data?.results ?? res.data?.data ?? []);
      return arr.length > 0
        ? [{ id: "b1", icon: "billing", color: "#EF4444", title: `${arr.length} unpaid bill(s) pending payment`, time: "Now", link: "/reception/billing?filter=pending" }]
        : [];
    }
    if (role === "doctor") {
      const res   = await API.get("/lab/requests/", { params: { status: "VERIFIED" } });
      const d     = res.data;
      const count = d?.count ?? (Array.isArray(d) ? d.length : (d?.results?.length ?? 0));
      return count > 0
        ? [{ id: "d1", icon: "results", color: "#059669", title: `${count} lab result(s) ready for review`, time: "Now", link: "/doctor/lab-requests?status=VERIFIED" }]
        : [];
    }
    return [];
  } catch {
    return [];
  }
}

const SIDEBAR_W   = 216;
const COLLAPSED_W = 56;

export default function DashboardLayout({ children }) {
  const { user, logout, isGroupAdmin } = useAuth();
  const [collapsed,     setCollapsed]     = useState(false);
  const [mobileOpen,    setMobileOpen]    = useState(false);
  const [showNotif,     setShowNotif]     = useState(false);
  const [showProfile,   setShowProfile]   = useState(false);
  const [notifs,        setNotifs]        = useState([]);
  const [notifsLoading, setNotifsLoading] = useState(false);
  const navigate   = useNavigate();
  const location   = useLocation();
  const notifRef   = useRef(null);
  const profileRef = useRef(null);

  const role        = user?.role ?? "admin";
  const baseNavGroups = NAV[role] ?? NAV.admin;
  // Branch Management is group-admin (or superuser) only — an ordinary
  // branch-scoped admin has nothing to do there (their one branch can't be
  // edited from that page), so the link shouldn't even appear for them.
  const navGroups = (role === "admin" && !isGroupAdmin)
    ? {
        ...baseNavGroups,
        main: (baseNavGroups.main ?? []).filter(item => item.to !== "/admin/branches"),
        help: (baseNavGroups.help ?? []).filter(item => item.to !== "/admin/lab-money"),   // Lab Money: manager + group admin only
      }
    : baseNavGroups;
  const groupLabels = GROUP_LABELS[role] ?? GROUP_LABELS.admin;
  const meta        = ROLE_META[role] ?? ROLE_META.admin;
  const { label: roleLabel, color: accent, ink: accentInk, initials } = meta;

  const username  = user?.username   ?? user?.name ?? "User";
  const firstName = user?.first_name ?? "";
  const lastName  = user?.last_name  ?? "";
  const fullName  = (firstName || lastName) ? `${firstName} ${lastName}`.trim() : username;
  const email     = user?.email      ?? "";
  const staffCode = user?.staff_code ?? "";
  const searchPH  = SEARCH_PLACEHOLDER[role] ?? "Search…";

  /* ── Notifications ── */
  const loadNotifs = useCallback(() => {
    setNotifsLoading(true);
    fetchNotifications(role, username)
      .then(setNotifs)
      .finally(() => setNotifsLoading(false));
  }, [role, username]);

  // Refetch whenever the user navigates to a new page — actions like
  // converting a prebooking or paying a bill happen on other pages, and
  // the bell needs to reflect that as soon as the user moves around, not
  // just once at login.
  useEffect(() => { loadNotifs(); }, [loadNotifs, location.pathname]);

  // Also poll periodically so the badge doesn't go stale during a long
  // stay on a single page (e.g. someone else pays the last pending bill).
  useEffect(() => {
    const id = setInterval(loadNotifs, 60000);
    return () => clearInterval(id);
  }, [loadNotifs]);

  /* ── Close dropdowns on outside click ── */
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current   && !notifRef.current.contains(e.target))   setShowNotif(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setShowProfile(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  /* ── Close mobile sidebar on route change ── */
  useEffect(() => {
    if (mobileOpen) setMobileOpen(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate]);

  const handleLogout = () => { logout(); navigate("/", { replace: true }); };

  /* ── Notification click: redirect to its page, then drop it from the list ── */
  const handleNotifClick = (n) => {
    setShowNotif(false);
    if (n.alertKey) dismissAlert(username, n.alertKey);          // opening an alert counts as seen: it must not return on the next poll
    if (n.link) navigate(n.link);
    setNotifs(prev => prev.filter(item => item.id !== n.id));
  };

  /* ── Dismiss a notification in place, without navigating anywhere ── */
  const handleNotifDismiss = (e, id) => {
    e.stopPropagation();
    const n = notifs.find(item => item.id === id);
    if (n?.alertKey) dismissAlert(username, n.alertKey);         // persisted per user, with an expiry (utils/alertState.js)
    setNotifs(prev => prev.filter(item => item.id !== id));
  };

  /* ─── NavItem ─── */
  const NavItem = ({ label, to, icon, onClose }) => (
    <NavLink
      to={to}
      end={to.split("/").length <= 2}
      onClick={onClose}
      style={({ isActive }) => ({
        display: "flex", alignItems: "center",
        gap: "10px",
        padding: collapsed ? "7px 0" : "7px 10px",
        justifyContent: collapsed ? "center" : "flex-start",
        borderRadius: "6px", marginBottom: "1px",
        textDecoration: "none", fontSize: "13px",
        fontWeight: isActive ? 600 : 500,
        color: isActive ? accentInk : "#475467",
        background: isActive ? `${accent}18` : "transparent",
        transition: "background 0.12s, color 0.12s", position: "relative",
      })}
      className="nav-item"
      title={collapsed ? label : undefined}
    >
      {({ isActive }) => (
        <>
          <span style={{ flexShrink: 0, color: isActive ? accentInk : "#98A2B3", display: "flex" }}>
            <Icon d={ICONS[icon]?.d ?? ICONS.dashboard.d} extra={ICONS[icon]?.extra} size={16} />
          </span>
          {!collapsed && (
            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {label}
            </span>
          )}
        </>
      )}
    </NavLink>
  );

  const NavGroup = ({ label, items, onClose }) =>
    !items || items.length === 0 ? null : (
      <div style={{ marginBottom: "4px" }}>
        {!collapsed && label && (
          <p style={{ fontSize: "11px", fontWeight: 600, color: "#98A2B3", padding: "12px 10px 4px", margin: 0 }}>{label}</p>
        )}
        {collapsed && label && <div style={{ height: "8px" }} />}
        {items.map(item => <NavItem key={item.to} {...item} onClose={onClose} />)}
      </div>
    );

  /* ─── Sidebar content ─── */
  const SidebarInner = ({ isCol, onClose }) => (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>

      {/* Brand */}
      <div style={{
        display: "flex", alignItems: "center", gap: "10px",
        padding: isCol ? "12px 0" : "12px 14px",
        borderBottom: "1px solid #E4E7EC", minHeight: "52px", boxSizing: "border-box",
        justifyContent: isCol ? "center" : "flex-start",
        flexShrink: 0, background: "#fff",
      }}>
        <div style={{
          width: "28px", height: "28px", borderRadius: "7px", flexShrink: 0,
          background: `${accent}18`, border: `1px solid ${accent}38`,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
            stroke={accentInk} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        </div>
        {!isCol && (
          <div>
            <div style={{ color: "#101828", fontWeight: 700, fontSize: "14px", lineHeight: "17px", letterSpacing: "-0.01em" }}>RHIMS</div>
            <div style={{ color: "#667085", fontSize: "11px", lineHeight: "14px" }}>Hospital Information System</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, overflowY: "auto", padding: "6px 8px 10px" }} className="rhims-scrollbar">
        <NavGroup label="Main"             items={navGroups.main    ?? []} onClose={onClose} />
        {navGroups.sections ? (
          navGroups.sections.map(sec => (
            <NavGroup key={sec.label} label={sec.label} items={sec.items} onClose={onClose} />
          ))
        ) : (
          <>
            <NavGroup label={groupLabels.catalog} items={navGroups.catalog ?? []} onClose={onClose} />
            {(navGroups.reports ?? []).length > 0 && (
              <NavGroup label={groupLabels.reports} items={navGroups.reports} onClose={onClose} />
            )}
            {(navGroups.website ?? []).length > 0 && (
              <NavGroup label={WEBSITE_GROUP_LABEL} items={navGroups.website} onClose={onClose} />
            )}
            {(navGroups.help ?? []).length > 0 && (
              <NavGroup label={groupLabels.help} items={navGroups.help} onClose={onClose} />
            )}
          </>
        )}
      </nav>

      {/* User card + logout */}
      <div style={{ borderTop: "1px solid #E4E7EC", padding: "8px", flexShrink: 0, background: "#fff" }}>
        {!isCol && (
          <div style={{
            display: "flex", alignItems: "center", gap: "9px",
            padding: "7px 10px", marginBottom: "2px",
            borderRadius: "6px", background: "#F6F7F9",
          }}>
            <div style={{
              width: "28px", height: "28px", borderRadius: "50%", flexShrink: 0,
              background: `${accent}18`, border: `1px solid ${accent}38`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "10px", fontWeight: 700, color: accentInk,
            }}>
              {initials}
            </div>
            <div style={{ overflow: "hidden", flex: 1, minWidth: 0 }}>
              <div style={{ color: "#101828", fontSize: "13px", lineHeight: "16px", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{fullName}</div>
              <div style={{ color: accentInk, fontSize: "11px", lineHeight: "14px", fontWeight: 500 }}>{roleLabel}</div>
            </div>
          </div>
        )}
        <button onClick={handleLogout} className="logout-btn"
          style={{
            display: "flex", alignItems: "center", gap: "9px", width: "100%",
            padding: isCol ? "7px 0" : "7px 10px",
            justifyContent: isCol ? "center" : "flex-start",
            borderRadius: "6px", background: "none", border: "none",
            cursor: "pointer", color: "#667085", fontSize: "13px", fontWeight: 500, transition: "all 0.12s",
          }}
          title={isCol ? "Log out" : undefined}>
          <Icon d={ICONS.logout.d} size={16} />
          {!isCol && <span>Log out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="dashboard-shell" style={{ display: "flex", overflow: "hidden", background: "var(--canvas)", "--accent": accent, "--accent-ink": accentInk, "--accent-tint": `${accent}18` }}>

      {/* ── Desktop sidebar ── */}
      <aside
        className="dashboard-sidebar"
        style={{
          display: "none", flexDirection: "column", flexShrink: 0,
          width: collapsed ? `${COLLAPSED_W}px` : `${SIDEBAR_W}px`,
          background: "#fff", borderRight: "1px solid #E4E7EC",
          transition: "width 0.2s cubic-bezier(.4,0,.2,1)",
          overflow: "hidden",
        }}>
        <SidebarInner isCol={collapsed} onClose={() => {}} />
      </aside>

      {/* ── Mobile overlay ── */}
      {mobileOpen && (
        <div style={{ position: "fixed", inset: 0, zIndex: 50 }} onClick={() => setMobileOpen(false)}>
          <div style={{ position: "absolute", inset: 0, background: "rgba(15,23,42,0.45)", backdropFilter: "blur(2px)" }} />
          <aside
            style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${SIDEBAR_W}px`, background: "#fff", borderRight: "1px solid #E4E7EC", zIndex: 51 }}
            onClick={e => e.stopPropagation()}>
            <SidebarInner isCol={false} onClose={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* ── Main area ── */}
      <div className="dashboard-main-col" style={{ display: "flex", flexDirection: "column", flex: 1, overflow: "hidden", minWidth: 0 }}>

        {/* ── Top Header ── */}
        <header className="dashboard-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 16px", height: "52px", flexShrink: 0, background: "#fff", borderBottom: "1px solid #E4E7EC" }}>

          {/* Left: burger + search */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: 0 }}>
            <button className="mobile-menu-btn"
              style={{ display: "none", background: "none", border: "none", cursor: "pointer", color: "#94A3B8", padding: "5px", borderRadius: "7px", flexShrink: 0 }}
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu">
              <Icon d={ICONS.menu.d} size={20} />
            </button>
            <button className="desktop-collapse-btn"
              style={{ background: "none", border: "none", cursor: "pointer", color: "#94A3B8", padding: "5px", borderRadius: "7px", transition: "all 0.15s", flexShrink: 0 }}
              onClick={() => setCollapsed(c => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onMouseEnter={e => { e.currentTarget.style.color = "#475569"; e.currentTarget.style.background = "#F1F5F9"; }}
              onMouseLeave={e => { e.currentTarget.style.color = "#94A3B8"; e.currentTarget.style.background = "none"; }}>
              <Icon d={ICONS.menu.d} size={18} />
            </button>
            <div style={{ position: "relative", flex: 1, maxWidth: "360px" }} className="header-search">
              <span style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "#94A3B8" }}>
                <Icon d={ICONS.search.d} size={15} />
              </span>
              <input type="text" placeholder={searchPH}
                style={{ width: "100%", height: "32px", padding: "0 12px 0 34px", borderRadius: "6px", border: "1px solid #E4E7EC", fontSize: "13px", color: "#344054", background: "#F6F7F9", outline: "none", boxSizing: "border-box", transition: "border-color 0.12s, background 0.12s" }}
                onFocus={e  => { e.target.style.borderColor = accentInk; e.target.style.background = "#fff"; }}
                onBlur={e   => { e.target.style.borderColor = "#E4E7EC"; e.target.style.background = "#F6F7F9"; }}
              />
            </div>
          </div>

          {/* Right: bell + divider + user */}
          <div style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0, marginLeft: "16px" }}>

            {/* ── Notification Bell ── */}
            <div ref={notifRef} style={{ position: "relative" }}>
              <button
                onClick={() => { setShowNotif(v => !v); if (!showNotif) loadNotifs(); setShowProfile(false); }}
                style={{ position: "relative", background: "none", border: "none", cursor: "pointer", padding: "7px", borderRadius: "9px", color: "#64748B", transition: "all 0.15s" }}
                onMouseEnter={e => { e.currentTarget.style.background = "#F1F5F9"; e.currentTarget.style.color = "#334155"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "none";    e.currentTarget.style.color = "#64748B"; }}
                aria-label="Notifications">
                <Icon d={ICONS.bell.d} size={19} />
                {notifs.length > 0 && (
                  <span aria-label={`${notifs.length} unread notification${notifs.length === 1 ? "" : "s"}`}
                    style={{ position: "absolute", top: "1px", right: "0px", minWidth: "17px", height: "17px", padding: "0 4px", boxSizing: "border-box", borderRadius: "9px", background: "#EF4444", border: "1.5px solid #fff", color: "#fff", fontSize: "10px", fontWeight: 700, lineHeight: "14px", textAlign: "center" }}>
                    {notifs.length > 9 ? "9+" : notifs.length}
                  </span>
                )}
              </button>

              {showNotif && (
                <div style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, width: "320px", background: "#fff", borderRadius: "10px", boxShadow: "0 8px 24px rgba(16,24,40,0.12)", border: "1px solid #E4E7EC", zIndex: 200, overflow: "hidden" }}>
                  <div style={{ padding: "10px 14px", borderBottom: "1px solid #E4E7EC", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "13px", fontWeight: 600, color: "#101828" }}>Notifications</span>
                    {notifs.length > 0 && (
                      <span style={{ fontSize: "11px", fontWeight: 600, color: "#fff", background: "#EF4444", borderRadius: "10px", padding: "1px 7px" }}>{notifs.length}</span>
                    )}
                  </div>
                  <div style={{ maxHeight: "320px", overflowY: "auto" }}>
                    {notifsLoading ? (
                      <div style={{ padding: "32px", textAlign: "center", color: "#94A3B8", fontSize: "13px" }}>Loading…</div>
                    ) : notifs.length === 0 ? (
                      <div style={{ padding: "28px 16px", textAlign: "center" }}>
                        <p style={{ fontSize: "13px", color: "#344054", fontWeight: 600, margin: 0 }}>You're all caught up</p>
                        <p style={{ fontSize: "12px", color: "#667085", margin: "2px 0 0" }}>No pending items right now.</p>
                      </div>
                    ) : notifs.map(n => {
                      const iconCfg = ICONS[n.icon] ?? ICONS.bell;
                      return (
                        <div key={n.id}
                          onClick={() => handleNotifClick(n)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => { if (e.key === "Enter" || e.key === " ") handleNotifClick(n); }}
                          style={{ padding: "10px 14px", borderBottom: "1px solid #F2F4F7", display: "flex", gap: "10px", alignItems: "flex-start", cursor: "pointer", transition: "background 0.12s" }}
                          onMouseEnter={e => e.currentTarget.style.background = "#FAFBFD"}
                          onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                          <div style={{ width: "28px", height: "28px", borderRadius: "7px", background: `${n.color}14`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={n.color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                              <path d={iconCfg.d} />
                            </svg>
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ fontSize: "13px", color: "#1E293B", fontWeight: 500, lineHeight: "1.4", margin: "0 0 3px" }}>{n.title}</p>
                            <p style={{ fontSize: "11px", color: "#94A3B8", margin: 0 }}>{n.time}</p>
                          </div>
                          <button
                            onClick={e => handleNotifDismiss(e, n.id)}
                            aria-label="Dismiss notification"
                            title="Dismiss"
                            style={{ flexShrink: 0, background: "none", border: "none", cursor: "pointer", padding: "4px", borderRadius: "6px", color: "#CBD5E1", display: "flex", alignItems: "center", justifyContent: "center" }}
                            onMouseEnter={e => { e.currentTarget.style.background = "#F1F5F9"; e.currentTarget.style.color = "#64748B"; }}
                            onMouseLeave={e => { e.currentTarget.style.background = "none"; e.currentTarget.style.color = "#CBD5E1"; }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M18 6 6 18 M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ padding: "8px 14px", borderTop: "1px solid #E4E7EC", textAlign: "center" }}>
                    <button onClick={() => { setShowNotif(false); loadNotifs(); }}
                      style={{ fontSize: "12px", color: accentInk, fontWeight: 600, background: "none", border: "none", cursor: "pointer" }}>
                      Refresh
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* ── Branch Switcher (group admins) / Branch Badge (branch admins) ── */}
            <BranchSwitcher />

            {/* Divider */}
            <div style={{ width: "1px", height: "24px", background: "#E8EDF4", margin: "0 4px" }} />

            {/* ── User Profile ── */}
            <div ref={profileRef} style={{ position: "relative" }}>
              <button
                onClick={() => { setShowProfile(v => !v); setShowNotif(false); }}
                style={{ display: "flex", alignItems: "center", gap: "8px", background: "none", border: "none", cursor: "pointer", padding: "5px 8px 5px 5px", borderRadius: "10px", transition: "background 0.15s" }}
                onMouseEnter={e => e.currentTarget.style.background = "#F8FAFC"}
                onMouseLeave={e => e.currentTarget.style.background = "none"}>
                <div style={{ width: "28px", height: "28px", borderRadius: "50%", background: `${accent}18`, border: `1px solid ${accent}38`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", fontWeight: 700, color: accentInk, flexShrink: 0 }}>
                  {initials}
                </div>
                <span className="header-username" style={{ color: "#344054", fontSize: "13px", fontWeight: 600, display: "none", whiteSpace: "nowrap" }}>{fullName || username}</span>
                <span className="header-chevron" style={{ display: "none", color: "#94A3B8" }}>
                  <Icon d={ICONS.chevDown.d} size={13} />
                </span>
              </button>

              {/* Profile Dropdown */}
              {showProfile && (
                <div style={{ position: "absolute", top: "calc(100% + 8px)", right: 0, width: "264px", background: "#fff", borderRadius: "10px", boxShadow: "0 8px 24px rgba(16,24,40,0.12)", border: "1px solid #E4E7EC", zIndex: 200, overflow: "hidden" }}>
                  {/* Avatar + name */}
                  <div style={{ padding: "14px 16px", borderBottom: "1px solid #E4E7EC", display: "flex", gap: "12px", alignItems: "center" }}>
                    <div style={{ width: "38px", height: "38px", borderRadius: "50%", background: `${accent}18`, border: `1px solid ${accent}38`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: 700, color: accentInk, flexShrink: 0 }}>
                      {initials}
                    </div>
                    <div style={{ overflow: "hidden" }}>
                      <p style={{ fontSize: "14px", fontWeight: 700, color: "#0F172A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", margin: 0 }}>{fullName || username}</p>
                      <p style={{ fontSize: "12px", color: accentInk, fontWeight: 500, margin: "1px 0 0" }}>{roleLabel}</p>
                    </div>
                  </div>

                  {/* Details */}
                  <div style={{ padding: "10px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    {[
                      { icon: ICONS.user.d,   label: "Username",   value: username },
                      email     ? { icon: ICONS.mail.d,   label: "Email",     value: email }     : null,
                      staffCode ? { icon: ICONS.shield.d, label: "Staff Code", value: staffCode } : null,
                    ].filter(Boolean).map(row => (
                      <div key={row.label} style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d={row.icon} />
                        </svg>
                        <div>
                          <p style={{ fontSize: "11px", color: "#667085", fontWeight: 500, margin: 0 }}>{row.label}</p>
                          <p style={{ fontSize: "13px", color: "#344054", fontWeight: 500, margin: "1px 0 0", wordBreak: "break-all" }}>{row.value}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Sign Out */}
                  <div style={{ padding: "8px 12px", borderTop: "1px solid #E4E7EC" }}>
                    <button onClick={handleLogout}
                      style={{ display: "flex", alignItems: "center", gap: "8px", width: "100%", padding: "7px 12px", borderRadius: "6px", border: "none", background: "#FEF3F2", color: "#B42318", fontSize: "13px", fontWeight: 600, cursor: "pointer", transition: "background 0.15s" }}
                      onMouseEnter={e => e.currentTarget.style.background = "#FEE4E2"}
                      onMouseLeave={e => e.currentTarget.style.background = "#FEF3F2"}>
                      <Icon d={ICONS.logout.d} size={15} />
                      Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ── Page Content ── */}
        <main className="dashboard-content" style={{ flex: 1, overflowY: "auto", padding: "16px", background: "var(--canvas)" }}>
          <div className="dashboard-page">{children}</div>
        </main>
      </div>

      <style>{`
        @media (min-width: 768px) {
          .dashboard-sidebar    { display: flex !important; }
          .mobile-menu-btn      { display: none !important; }
          .desktop-collapse-btn { display: flex !important; }
          .header-username,
          .header-chevron       { display: flex !important; }
          main { padding: 20px 24px !important; }
        }
        @media (max-width: 767px) {
          .desktop-collapse-btn { display: none !important; }
          .mobile-menu-btn      { display: flex !important; }
          .header-search        { display: none !important; }
        }
        .nav-item:hover:not([aria-current="page"]) {
          background: #F2F4F7 !important;
          color: #101828 !important;
        }
        .nav-item:hover:not([aria-current="page"]) span {
          color: #344054 !important;
        }
        .logout-btn:hover { background: #FEF3F2 !important; color: #B42318 !important; }
        .dashboard-shell { height: 100vh; height: 100dvh; }
        .dashboard-page { max-width: 1320px; margin: 0 auto; }
        .rhims-scrollbar::-webkit-scrollbar       { width: 4px; }
        .rhims-scrollbar::-webkit-scrollbar-track  { background: transparent; }
        .rhims-scrollbar::-webkit-scrollbar-thumb  { background: #D0D5DD; border-radius: 4px; }
        .rhims-scrollbar { scrollbar-width: thin; scrollbar-color: #D0D5DD transparent; }

        /* ─── Global print reset ───
           Whenever any page inside the dashboard is printed, strip away the
           app chrome (sidebar, header, scroll containers) so only the
           printable content the page itself supplies (e.g. #bill-print)
           ends up on paper — no nav, no bell, no avatar. */
        @media print {
          .dashboard-sidebar,
          .dashboard-header,
          .mobile-menu-btn,
          .no-print {
            display: none !important;
          }
          html, body, #root {
            height: auto !important;
            overflow: visible !important;
            background: #fff !important;
          }
          .dashboard-shell,
          .dashboard-main-col,
          .dashboard-content {
            display: block !important;
            height: auto !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
            background: #fff !important;
          }
        }
      `}</style>
    </div>
  );
}