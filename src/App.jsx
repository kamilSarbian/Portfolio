import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, useLocation, useNavigationType } from "react-router-dom";
import { useTranslation } from "react-i18next";

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import RouteMeta from "./components/RouteMeta";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import { decodeHashTarget } from "./routeErrors";
import {
  THEME_COLORS,
  isTheme,
  nextTheme,
  readStoredTheme,
  resolveTheme,
  writeStoredTheme,
} from "./theme";

function getLocalStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// index.html already resolved the theme before the first paint; start from it.
function getInitialTheme() {
  const applied = document.documentElement.dataset.theme;
  if (isTheme(applied)) return applied;
  return resolveTheme(readStoredTheme(getLocalStorage()), window.matchMedia?.("(prefers-color-scheme: light)").matches);
}

const Projects = lazy(() => import("./pages/Projects"));
const ProjectPwned = lazy(() => import("./pages/ProjectPwned"));
const ProjectImageEditor = lazy(() => import("./pages/ProjectImageEditor"));
const ProjectImageClassifier = lazy(() => import("./pages/ProjectImageClassifier"));
const ProjectAuth = lazy(() => import("./pages/ProjectAuth"));
const ProjectJarvis = lazy(() => import("./pages/ProjectJarvis"));
const ProjectLivingStartpakke = lazy(() => import("./pages/ProjectLivingStartpakke"));
const ProjectHospitalityWordpress = lazy(() => import("./pages/ProjectHospitalityWordpress"));
const ProjectNovaMarket = lazy(() => import("./pages/ProjectNovaMarket"));
const ProjectNordicHearth = lazy(() => import("./pages/ProjectNordicHearth"));
const ProjectNordicHearthClose = lazy(() => import("./pages/ProjectNordicHearthClose"));
const ProjectHandTracking = lazy(() => import("./pages/ProjectHandTracking"));

// The last path whose heading received focus. Module-level because RouteScroll
// remounts with every route; null until the first page has rendered.
let previousPath = null;

function focusMainHeading() {
  const heading = document.querySelector("main h1");
  if (!heading) return;
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
}

// Scroll position of every visited history entry, so the browser's Back button
// returns to where the visitor was. Module-level, it outlives route remounts.
const scrollPositions = new Map();

// Restores a saved position. The page may still be growing (late fonts or
// images), which would clamp the scroll, so keep trying for up to a second.
function restoreScroll(top) {
  const deadline = performance.now() + 1000;
  const step = () => {
    window.scrollTo({ top, left: 0, behavior: "auto" });
    if (Math.abs(window.scrollY - top) > 1 && performance.now() < deadline) {
      requestAnimationFrame(step);
    }
  };
  step();
}

// Coming back to the projects list from a case study: bring that project's
// card into view and focus its title link instead of jumping to the top.
function returnToProjectCard(fromPath) {
  const link = [...document.querySelectorAll(".project-card h2 a")].find(
    (anchor) => anchor.getAttribute("href") === fromPath,
  );
  if (!link) return false;
  link.closest(".project-card").scrollIntoView({ behavior: "auto", block: "center" });
  link.focus({ preventScroll: true });
  return true;
}

function RouteScroll() {
  const { hash, pathname, key } = useLocation();
  const navigationType = useNavigationType();

  // Remember this entry's scroll position while the visitor is on it.
  useEffect(() => {
    let frame = 0;
    const save = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => scrollPositions.set(key, window.scrollY));
    };
    window.addEventListener("scroll", save, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", save);
    };
  }, [key]);

  useEffect(() => {
    // Back and forward restore the position the visitor left this entry at.
    if (navigationType === "POP" && scrollPositions.has(key)) {
      restoreScroll(scrollPositions.get(key));
      previousPath = pathname;
      return undefined;
    }

    if (!hash && pathname === "/projects" && previousPath?.startsWith("/projects/")) {
      const from = previousPath;
      previousPath = pathname;
      if (returnToProjectCard(from)) return undefined;
    }

    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      // After a client-side navigation, move focus to the new page's heading
      // so keyboard and screen-reader users start at the new content. The
      // first page load keeps the browser's default focus.
      if (previousPath !== null && previousPath !== pathname) focusMainHeading();
      previousPath = pathname;
      return undefined;
    }
    previousPath = pathname;

    const targetId = decodeHashTarget(hash);
    const timer = window.setTimeout(() => {
      const target = document.getElementById(targetId);
      if (!target) return;

      target.scrollIntoView({ behavior: "auto", block: "start" });
      target.focus({ preventScroll: true });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [hash, pathname, key, navigationType]);

  return null;
}

export default function App() {
  const { t } = useTranslation();
  const location = useLocation();

  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
  }, [theme]);

  // Until the visitor picks a theme, follow the operating system when it changes.
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-color-scheme: light)");
    if (!query) return undefined;
    const follow = (event) => {
      if (!readStoredTheme(getLocalStorage())) setTheme(event.matches ? "light" : "dark");
    };
    query.addEventListener("change", follow);
    return () => query.removeEventListener("change", follow);
  }, []);

  function toggleTheme() {
    setTheme((current) => {
      const next = nextTheme(current);
      writeStoredTheme(getLocalStorage(), next);
      return next;
    });
  }

  const routeFallback = (
    <div className="card route-loading">
      <p className="p" role="status">{t("routeLoading")}</p>
    </div>
  );

  function skipToContent(event) {
    const main = document.getElementById("main");
    if (!main) return;
    event.preventDefault();
    main.focus();
  }

  return (
    <div className={`app ${theme}`}>
      <RouteMeta />

      <a className="skip-link" href="#main" onClick={skipToContent}>
        {t("a11y.skipToContent")}
      </a>

      <Navbar theme={theme} onToggleTheme={toggleTheme} />

      <main className="container" id="main" tabIndex={-1}>
        {/* Keyed by path so a failed route recovers on navigation and each
            route shows the loading fallback instead of the previous page. */}
        <RouteErrorBoundary key={location.pathname}>
          <Suspense fallback={routeFallback}>
            <RouteScroll />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/projects/auth-api" element={<ProjectAuth />} />
              <Route path="/projects/jarvis-ai-environment" element={<ProjectJarvis />} />
              <Route path="/projects/living-startpakke" element={<ProjectLivingStartpakke />} />
              <Route path="/projects/hospitality-wordpress" element={<ProjectHospitalityWordpress />} />
              <Route path="/projects/nova-market" element={<ProjectNovaMarket />} />
              <Route path="/projects/nordic-hearth" element={<ProjectNordicHearth />} />
              <Route path="/projects/nordic-hearth-close" element={<ProjectNordicHearthClose />} />
              <Route path="/projects/password-checker" element={<ProjectPwned />} />
              <Route path="/projects/image-editor" element={<ProjectImageEditor />} />
              <Route path="/projects/image-classifier" element={<ProjectImageClassifier />} />
              <Route path="/projects/hand-tracking" element={<ProjectHandTracking />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </main>

      <Footer />
    </div>
  );
}
