
import {
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Sidebar } from "../sidebar";
import { Overlay, OnboardingTour } from "../overlays";
import { HeaderOne } from "../header";
import ShortcutsDialog from "@/shared/ui/ShortcutsDialog";
import BottomNav from "./BottomNav";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

import { Outlet, useLocation, useNavigate } from "react-router-dom";
import AuthContext from "../../contexts/AuthContext";
import { useLocale } from "../../contexts/LocaleContext";
import { useToast } from "../../contexts/ToastContext";

import { ThemeContext } from "../../contexts/ThemeContext";

interface LayoutProps {
  /** Extra background class applied to the content wrapper. */
  bg?: string;
  /** Replaces the default mobile sidebar overlay. */
  overlay?: ReactNode;
  /** Rendered after the routed page inside the content wrapper. */
  children?: ReactNode;
}

const PAGE_FALLBACK = (
  <div className="flex h-[calc(100vh-64px)] w-full items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand border-t-transparent" />
  </div>
);

function Layout({ bg, overlay, children }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  // Frame 06 keeps the admin's impersonation banner visible on every shell
  // page; both the restore action and its auto-restore notice surface here.
  const { user, logout, impersonating, stopImpersonating } =
    useContext(AuthContext);
  const { t } = useLocale();
  const { showToast } = useToast();
  // Settings keeps its own nested AnimatePresence, so it only fades once per
  // section instead of remounting on every settings tab.
  const pageKey = location.pathname.startsWith("/settings")
    ? "/settings"
    : location.pathname;
  const [sidebar, setSidebar] = useState(
    typeof window !== "undefined" && window.innerWidth > 1024
  );
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const openShortcuts = useCallback(() => setShortcutsOpen(true), []);
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), []);
  const handleSidebarToggle = useCallback(() => setSidebar((open) => !open), []);
  const handleSidebarClose = useCallback(() => setSidebar(false), []);
  const handleSidebarOpen = useCallback(() => setSidebar(true), []);
  const { shortcuts } = useKeyboardShortcuts({
    user,
    navigate,
    onOpenHelp: openShortcuts,
    enabled: Boolean(user) && !shortcutsOpen,
  });
  const [theme, setTheme] = useState(() => {
    const storedTheme = localStorage.getItem("theme");
    return storedTheme === "" || storedTheme ? storedTheme : "";
  });
  const [lastPathname, setLastPathname] = useState(location.pathname);

  // On phones the sidebar is an off-canvas drawer; any navigation should
  // dismiss it. Adjust during render so the new route is never committed with
  // the previous route's open drawer.
  if (lastPathname !== location.pathname) {
    setLastPathname(location.pathname);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebar(false);
    }
  }

  // ThemeContext's contract takes no arguments; wrap the setter so a consumer
  // calling `setTheme("dark")` typechecks against `{ setTheme: () => void }`.
  const themeValue = useMemo(
    () => ({ theme, setTheme: (value?: string) => setTheme(value ?? "") }),
    [theme, setTheme]
  );

  const handleLogout = useCallback(() => {
    logout();
    navigate("/signin");
  }, [logout, navigate]);

  const handleStopImpersonating = useCallback(async () => {
    const result = await stopImpersonating();
    if (result?.success) {
      showToast(t("impersonation.returned"), "success");
      navigate("/users");
    }
  }, [stopImpersonating, showToast, t, navigate]);

  useEffect(() => {
    const handleAutoRestored = () =>
      showToast(t("impersonation.expired"), "info");
    window.addEventListener("impersonation:auto-restored", handleAutoRestored);
    return () =>
      window.removeEventListener("impersonation:auto-restored", handleAutoRestored);
  }, [showToast, t]);

  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth >= 1024 || !sidebar) {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSidebar(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [sidebar]);

  return (
    <ThemeContext.Provider value={themeValue}>
      <div className={`layout-wrapper ${sidebar ? "active" : ""} w-full bg-canvas`}>
        <div className="relative flex w-full">
          {user ? (
            <Sidebar
              handleActive={handleSidebarToggle}
              user={user}
              handleLogout={handleLogout}
              open={sidebar}
            />
          ) : (
            <div>Sidebar render ...</div>
          )}
          {/* Only show overlay on mobile when sidebar is active */}
          {overlay ? overlay : sidebar && <Overlay handleClick={handleSidebarClose} />}
          <div
            className={`body-wrapper min-h-screen flex-1 overflow-x-hidden bg-canvas pb-[72px] md:pb-0 ${
              bg || ""
            }`}
          >
            {user && impersonating && (
              <div
                role="status"
                className="sticky top-0 z-[80] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-warning/40 bg-warning-soft px-4 py-2"
              >
                <p className="text-label font-semibold text-warning">
                  {t("impersonation.banner", {
                    name: user.full_name || user.email || "",
                  })}
                </p>
                <button
                  type="button"
                  onClick={handleStopImpersonating}
                  className="text-label font-bold text-brand hover:underline"
                >
                  {t("impersonation.return")}
                </button>
              </div>
            )}
            <HeaderOne
              handleSidebar={handleSidebarToggle}
              sidebarOpen={sidebar}
              onOpenShortcuts={openShortcuts}
            />
            <Suspense
              fallback={PAGE_FALLBACK}
            >
              <div key={pageKey} className="motion-page">
                <Outlet />
              </div>
            </Suspense>
            <OnboardingTour />
            {children}
          </div>
          {user && (
            <BottomNav role={user.role} onOpenMenu={handleSidebarOpen} />
          )}
          {user && shortcutsOpen && (
            <ShortcutsDialog
              open
              shortcuts={shortcuts}
              onClose={closeShortcuts}
            />
          )}
        </div>
      </div>
    </ThemeContext.Provider>
  );
}

export default Layout;
