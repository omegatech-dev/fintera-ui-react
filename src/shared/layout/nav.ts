import {
  faBookOpen,
  faBuilding,
  faChartColumn,
  faClipboardList,
  faFileAlt,
  faHandHoldingDollar,
  faHome,
  faPercent,
  faSliders,
  faSun,
  faUsers,
  faWallet,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import type { AuthUser } from "../auth/session";

type NavTo = string | ((user: AuthUser | null | undefined) => string);

export interface NavItem {
  to: NavTo;
  labelKey: string;
  icon: IconDefinition;
  roles: string[];
  exact?: boolean;
  shortcut?: string;
  match?: string[];
  exclude?: string[];
  bottomNav?: boolean;
}

export interface ResolvedNavItem extends NavItem {
  resolvedTo: string;
}

// Single source of truth for navigation and active-state matching.
// `to` may be a string or a (user) => string resolver. `match` extends the
// active prefixes beyond `to`; `exclude` removes prefixes from the match.
const NAV_ITEMS: NavItem[] = [
  {
    to: "/",
    labelKey: "dashboard.dashboard",
    icon: faHome,
    roles: ["admin", "collaborator"],
    exact: true,
    shortcut: "d",
  },
  {
    to: "/payments",
    labelKey: "dashboard.payments",
    icon: faWallet,
    roles: ["admin", "collaborator"],
    shortcut: "p",
  },
  {
    to: "/commissions",
    labelKey: "dashboard.commissions",
    icon: faPercent,
    roles: ["admin"],
    match: ["/commissions"],
    shortcut: "m",
  },
  {
    to: "/contracts",
    labelKey: "dashboard.contracts",
    icon: faFileAlt,
    roles: ["admin", "collaborator"],
    shortcut: "c",
  },
  {
    to: "/projects",
    labelKey: "dashboard.projects",
    icon: faBuilding,
    roles: ["admin", "collaborator"],
    shortcut: "r",
  },
  {
    to: "/users",
    labelKey: "dashboard.users",
    icon: faUsers,
    roles: ["admin", "collaborator"],
    shortcut: "u",
  },
  {
    to: "/analytics",
    labelKey: "dashboard.analytics",
    icon: faChartColumn,
    roles: ["admin"],
    shortcut: "a",
  },
  {
    to: "/audits",
    labelKey: "dashboard.audits",
    icon: faClipboardList,
    roles: ["admin"],
    shortcut: "l",
  },
  {
    to: "/docs",
    labelKey: "docs.title",
    icon: faBookOpen,
    roles: ["admin", "collaborator"],
    shortcut: "g",
  },
  {
    to: "/settings",
    labelKey: "settings.admin.nav",
    icon: faSliders,
    roles: ["admin", "collaborator"],
    match: ["/settings"],
    exclude: ["/settings/user/"],
    shortcut: "s",
  },
];

// Regular users land on their own financial summary instead of the admin menu.
const USER_NAV_ITEMS: NavItem[] = [
  {
    to: (user) => `/financing/user/${user?.id ?? ""}`,
    labelKey: "dashboard.financialDashboard",
    icon: faHandHoldingDollar,
    roles: ["user"],
    match: ["/financing/user"],
  },
];

// Sellers get a focused workspace: day overview, clients, collections,
// commissions and documents. Admin-only sections are intentionally absent.
const SELLER_NAV_ITEMS: NavItem[] = [
  {
    to: "/",
    labelKey: "seller.myDay",
    icon: faSun,
    roles: ["seller"],
    exact: true,
    shortcut: "d",
  },
  {
    to: "/vendedor/clientes",
    labelKey: "seller.myClients",
    icon: faUsers,
    roles: ["seller"],
    match: ["/vendedor/clientes"],
    shortcut: "c",
  },
  {
    to: "/vendedor/cobros",
    labelKey: "seller.collections",
    icon: faWallet,
    roles: ["seller"],
    match: ["/vendedor/cobros"],
    shortcut: "b",
  },
  {
    to: "/vendedor/comisiones",
    labelKey: "seller.tabCommissions",
    icon: faPercent,
    roles: ["seller"],
    match: ["/vendedor/comisiones"],
    shortcut: "m",
  },
  {
    to: "/vendedor/documentos",
    labelKey: "seller.documents",
    icon: faBookOpen,
    roles: ["seller"],
    match: ["/vendedor/documentos"],
    shortcut: "o",
  },
  {
    to: "/docs",
    labelKey: "docs.title",
    icon: faBookOpen,
    roles: ["seller"],
    shortcut: "g",
    bottomNav: false,
  },
];

export function isRouteActive(
  pathname: string | null | undefined,
  to: string | null | undefined
): boolean {
  if (!pathname) return false;
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

function resolveTo(item: NavItem, user: AuthUser | null | undefined): string {
  if (typeof item.to === "function") return item.to(user);
  return item.to;
}

export function isItemActive(
  item: NavItem,
  user: AuthUser | null | undefined,
  pathname: string | null | undefined
): boolean {
  if (item.exact) return pathname === item.to;
  const prefixes = item.match || [resolveTo(item, user)];
  const excluded = item.exclude || [];
  return (
    prefixes.some((prefix) => isRouteActive(pathname, prefix)) &&
    !excluded.some((prefix) => isRouteActive(pathname, prefix))
  );
}

export function getNavItems(
  user: AuthUser | null | undefined
): ResolvedNavItem[] {
  const role = user?.role;
  const source =
    role === "user"
      ? USER_NAV_ITEMS
      : role === "seller"
        ? SELLER_NAV_ITEMS
        : NAV_ITEMS;
  return source
    .filter((item) => item.roles.includes(role ?? ""))
    .map((item) => ({ ...item, resolvedTo: resolveTo(item, user) }));
}

// Action shortcuts use a separate `n` chord so they never collide with the
// navigation map. They are resolved by role like the sidebar.
interface ActionShortcut {
  id: string;
  labelKey: string;
  keys: string[];
  to: string;
  roles: string[];
}

const ACTION_SHORTCUTS: ActionShortcut[] = [
  {
    id: "new-project",
    labelKey: "shortcuts.newProject",
    keys: ["n", "p"],
    to: "/projects/create",
    roles: ["admin", "collaborator"],
  },
  {
    id: "new-user",
    labelKey: "shortcuts.newUser",
    keys: ["n", "u"],
    to: "/users/create",
    roles: ["admin", "collaborator"],
  },
  {
    id: "new-reservation",
    labelKey: "shortcuts.newReservation",
    keys: ["n", "r"],
    to: "/projects",
    roles: ["seller"],
  },
  {
    id: "new-client",
    labelKey: "shortcuts.newClient",
    keys: ["n", "c"],
    to: "/vendedor/clientes/historicos",
    roles: ["seller"],
  },
];

export function getActionShortcuts(
  user: AuthUser | null | undefined
): Pick<ActionShortcut, "id" | "labelKey" | "keys" | "to">[] {
  const role = user?.role;
  return ACTION_SHORTCUTS.filter((item) => item.roles.includes(role ?? "")).map(
    ({ id, labelKey, keys, to }) => ({ id, labelKey, keys, to })
  );
}

// Chord shortcuts (g + letter) resolved from the same source as the sidebar so
// routes and roles can never drift from the visible navigation.
export interface NavShortcut {
  keys: string[];
  labelKey: string;
  to: string;
}

export function getNavShortcuts(
  user: AuthUser | null | undefined
): NavShortcut[] {
  return getNavItems(user)
    .filter((item) => Boolean(item.shortcut))
    .map((item) => ({
      keys: ["g", item.shortcut ?? ""],
      labelKey: item.labelKey,
      to: item.resolvedTo,
    }));
}
