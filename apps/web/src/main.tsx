import React from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  Link,
  useMatch,
  useParams,
} from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  Home,
  Gamepad2,
  CalendarDays,
  Users,
  LibraryBig,
  Trophy,
  Settings,
  PanelLeftClose,
  Sun,
  Moon,
  AudioLines,
} from "lucide-react";
import { queryClient, useUI, useData } from "./lib";
import { Dashboard, GameLibrary } from "./pages-dashboard";
import { Players } from "./features/players";
import { Resources } from "./features/resources";
import { Events } from "./features/events";
import { Reports } from "./features/reports";
import { SettingsPage } from "./features/settings";
import { Configure } from "./features/configure-game";
import { Host } from "./features/host-game";
import { Projection } from "./features/projection";
import { AudioRuntime, EventAudio } from "./features/event-audio";
import "./styles.css";

const navigation = [
  { label: "Home", url: "/home", icon: Home },
  { label: "Games", url: "/games", icon: Gamepad2 },
  { label: "Players", url: "/players", icon: Users },
  { label: "Events", url: "/events", icon: CalendarDays },
  { label: "Event Audio & Playlist", url: "/event-audio", icon: AudioLines },
  { label: "Game Resources", url: "/resources", icon: LibraryBig },
  { label: "Results", url: "/results", icon: Trophy },
  { label: "Settings", url: "/settings", icon: Settings },
];
const redirects: Record<string, string> = {
  dashboard: "/home",
  teams: "/players?tool=teams",
  "player-picker": "/players?tool=picker",
  questions: "/resources",
  "question-packs": "/resources?tab=packs",
  media: "/resources?tab=media",
  categories: "/resources?categories=1",
  history: "/results",
  leaderboard: "/results?tab=leaderboard",
  "reports/participation": "/results?tab=participation",
  live: "/home",
};
const compactHostQuery =
  "(min-width: 721px) and (max-width: 1366px), (min-width: 721px) and (max-height: 820px)";
function LegacySettings() {
  const { section } = useParams();
  return <Navigate to={`/settings?tab=${section ?? "system"}`} replace />;
}
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: string }
> {
  state = { error: "" };
  static getDerivedStateFromError(e: Error) {
    return { error: e.message };
  }
  render() {
    return this.state.error ? (
      <div className="fatal">
        <h1>Something interrupted GameHub</h1>
        <p>{this.state.error}</p>
        <button onClick={() => location.reload()}>Reload application</button>
      </div>
    ) : (
      this.props.children
    );
  }
}
function Layout() {
  const { dark, toggle, toast } = useUI();
  const { data: settings } = useData("/settings");
  const appName = settings?.system?.applicationName ?? "GameHub";
  const location = useLocation();
  const isHostSession = !!useMatch("/play/:sessionId");
  const [compactViewport, setCompactViewport] = React.useState(
    () => window.matchMedia(compactHostQuery).matches,
  );
  const [hostNavOpen, setHostNavOpen] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(window.innerWidth < 720);
  const sidebarToggle = React.useRef<HTMLButtonElement>(null);
  const sidebar = React.useRef<HTMLElement>(null);
  const compactHost = isHostSession && compactViewport;
  const navCollapsed = compactHost ? !hostNavOpen : collapsed;
  const setNavCollapsed = compactHost
    ? (next: boolean) => setHostNavOpen(!next)
    : setCollapsed;
  function closeNavigation() {
    setNavCollapsed(true);
    sidebarToggle.current?.focus();
  }
  React.useEffect(() => {
    const mobile = window.matchMedia("(max-width: 719px)");
    const compact = window.matchMedia(compactHostQuery);
    const resize = (event: MediaQueryListEvent) => setCollapsed(event.matches);
    const resizeHost = (event: MediaQueryListEvent) => {
      setCompactViewport(event.matches);
      setHostNavOpen(false);
    };
    mobile.addEventListener("change", resize);
    compact.addEventListener("change", resizeHost);
    return () => {
      mobile.removeEventListener("change", resize);
      compact.removeEventListener("change", resizeHost);
    };
  }, []);
  const page =
    navigation.find(
      (i) =>
        location.pathname === i.url ||
        location.pathname.startsWith(i.url + "/"),
    )?.label ?? "Game session";
  React.useEffect(() => {
    document.title = `${page} · ${appName}`;
  }, [appName, page]);
  React.useEffect(() => {
    if (compactHost && hostNavOpen)
      sidebar.current?.querySelector("a")?.focus();
  }, [compactHost, hostNavOpen]);
  return (
    <div
      className={`app ${dark ? "dark" : "light"} ${navCollapsed ? "collapsed" : ""} ${compactHost ? "compact-host" : ""}`}
    >
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {!navCollapsed && (
        <button
          className="mobile-nav-scrim"
          aria-label="Close navigation"
          onClick={closeNavigation}
        />
      )}
      <aside
        className="sidebar"
        id="main-navigation"
        inert={navCollapsed}
        ref={sidebar}
        onKeyDown={(event) => {
          if (compactHost && event.key === "Escape") {
            event.stopPropagation();
            closeNavigation();
          }
        }}
        onClick={(e) => {
          if (
            (compactHost || window.innerWidth < 720) &&
            (e.target as HTMLElement).closest("a")
          )
            setNavCollapsed(true);
        }}
      >
        <Link to="/home" className="brand" aria-label={`${appName} home`}>
          <div className="brand-mark">
            <Gamepad2 size={27} />
          </div>
          <span>
            {appName === "GameHub" ? (
              <>
                game<span className="brand-accent">hub</span>
              </>
            ) : (
              appName
            )}
          </span>
        </Link>
        <nav aria-label="Main navigation" className="nav-group">
          {navigation.map(({ label, url, icon: Icon }) => (
            <NavLink key={url} to={url}>
              <Icon size={19} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <div>
            <button
              className="bare"
              ref={sidebarToggle}
              aria-label="Toggle sidebar"
              aria-expanded={!navCollapsed}
              aria-controls="main-navigation"
              onClick={() => setNavCollapsed(!navCollapsed)}
            >
              <PanelLeftClose size={20} />
            </button>
            <span className="breadcrumb">{page}</span>
          </div>
          <button
            className="bare"
            onClick={toggle}
            aria-label="Toggle color theme"
          >
            {dark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </header>
        <main id="main-content" tabIndex={-1}>
          <Outlet context={compactHost} />
        </main>
        <AudioRuntime settings={settings?.sound} />
      </div>
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Routes>
            <Route path="/display/:sessionId" element={<Projection />} />
            <Route element={<Layout />}>
              <Route index element={<Navigate to="/home" replace />} />
              <Route path="home" element={<Dashboard />} />
              <Route path="games" element={<GameLibrary />} />
              <Route path="players" element={<Players />} />
              <Route path="resources" element={<Resources />} />
              <Route path="events" element={<Events />} />
              <Route path="event-audio" element={<EventAudio />} />
              <Route path="results" element={<Reports />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="settings/:section" element={<LegacySettings />} />
              <Route path="games/:gameId/setup" element={<Configure />} />
              <Route path="games/:gameId/configure" element={<Configure />} />
              <Route path="play/:sessionId" element={<Host />} />
              {Object.entries(redirects).map(([path, to]) => (
                <Route
                  key={path}
                  path={path}
                  element={<Navigate to={to} replace />}
                />
              ))}
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
