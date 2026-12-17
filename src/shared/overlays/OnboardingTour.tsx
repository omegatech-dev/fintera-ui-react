import { useEffect, useContext, useRef } from "react";
import { useOnboarding } from "../../contexts/OnboardingContext";
import { useLocation } from "react-router-dom";
import AuthContext from "../../contexts/AuthContext";

const OnboardingTour = () => {
    const { startTour, isTourCompleted } = useOnboarding();
    const location = useLocation();
    const { user } = useContext(AuthContext);
    const startTourRef = useRef(startTour);
    const pathnameRef = useRef(location.pathname);
    const roleRef = useRef(user?.role);
    const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Keep the latest values reachable from the stable window listener.
    useEffect(() => {
        startTourRef.current = startTour;
        pathnameRef.current = location.pathname;
        roleRef.current = user?.role;
    });

    useEffect(() => {
        const path = location.pathname;
        const isSeller = user?.role === "seller";
        let tourKey = null;

        if (path === "/" || path === "/home") {
            tourKey = isSeller ? "sellerHome" : "home";
        } else if (path.startsWith("/projects")) {
            tourKey = "projects";
        } else if (path.startsWith("/users")) {
            tourKey = "users";
        } else if (path.startsWith("/audits")) {
            tourKey = "audits";
        } else if (path.startsWith("/analytics")) {
            tourKey = "analytics";
        } else if (path.startsWith("/financing/user")) {
            tourKey = "financing";
        }

        if (tourKey && !isTourCompleted(tourKey)) {
            // Small delay to ensure all elements are rendered
            const timer = setTimeout(() => {
                startTour(tourKey);
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, [isTourCompleted, location.pathname, startTour, user?.role]);

    useEffect(() => {
        const pathToTourKey = (path: string) => {
            const isSeller = roleRef.current === "seller";
            if (path === "/" || path === "/home") return isSeller ? "sellerHome" : "home";
            if (path.startsWith("/projects")) return "projects";
            if (path.startsWith("/users")) return "users";
            if (path.startsWith("/audits")) return "audits";
            if (path.startsWith("/analytics")) return "analytics";
            if (path.startsWith("/financing/user")) return "financing";
            return null;
        };

        const handleStartTour = (event: Event) => {
            // Use tourKey from event, or derive from current path so the user gets the tour for the page they're on
            const detail = (event as CustomEvent<{ tourKey?: string }>).detail;
            const tourKey = detail?.tourKey ?? pathToTourKey(pathnameRef.current);
            if (!tourKey) return;
            // Small delay to allow the profile menu to close
            if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
            restartTimerRef.current = setTimeout(() => {
                restartTimerRef.current = null;
                startTourRef.current(tourKey);
            }, 300);
        };

        window.addEventListener("start-onboarding-tour", handleStartTour);
        return () => {
            window.removeEventListener("start-onboarding-tour", handleStartTour);
            if (restartTimerRef.current) {
                clearTimeout(restartTimerRef.current);
                restartTimerRef.current = null;
            }
        };
    }, []);

    return null;
};

export default OnboardingTour;
