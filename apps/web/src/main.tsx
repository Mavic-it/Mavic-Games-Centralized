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
} from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Gamepad2,
  CalendarDays,
  SlidersHorizontal,
  Users,
  UsersRound,
  Shuffle,
  BookOpen,
  LibraryBig,
  Images,
  Tags,
  History,
  Trophy,
  ChartNoAxesCombined,
  Settings,
  Monitor,
  Volume2,
  DatabaseBackup,
  PanelLeftClose,
  Sun,
  Moon,
  Sparkles,
  CircleHelp,
  Radio,
} from "lucide-react";
import { queryClient, useUI, useData } from "./lib";
import { Dashboard, GameLibrary } from "./pages-dashboard";
import {
  Players,
  Teams,
  Questions,
  Packs,
  Media,
  Categories,
  Events,
  Reports,
  SettingsPage,
  Picker,
} from "./pages-resources";
import { Configure, Host, LiveSessions, Projection } from "./pages-game";
import { Badge } from "./components/common";
import "./styles.css";
const groups = [
  {
    label: "WORKSPACE",
    items: [
      ["Dashboard", "/dashboard", LayoutDashboard],
      ["Game library", "/games", Gamepad2],
      ["Events", "/events", CalendarDays],
      ["Live controller", "/live", SlidersHorizontal],
    ],
  },
  {
    label: "YOUR RESOURCES",
    items: [
      ["Player masterlist", "/players", Users],
      ["Team management", "/teams", UsersRound],
      ["Random player picker", "/player-picker", Shuffle],
      ["Question bank", "/questions", BookOpen],
      ["Question packs", "/question-packs", LibraryBig],
      ["Media library", "/media", Images],
      ["Categories", "/categories", Tags],
    ],
  },
  {
    label: "INSIGHTS",
    items: [
      ["Game history", "/history", History],
      ["Leaderboard", "/leaderboard", Trophy],
      ["Player participation", "/reports/participation", ChartNoAxesCombined],
    ],
  },
  {
    label: "PREFERENCES",
    items: [
      ["Game settings", "/settings/games", Gamepad2],
      ["Display settings", "/settings/display", Monitor],
      ["Sound settings", "/settings/sound", Volume2],
      ["Backup & restore", "/settings/backup", DatabaseBackup],
      ["System settings", "/settings/system", Settings],
    ],
  },
];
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
  React.useEffect(() => {
    document.title = appName;
  }, [appName]);
  const location = useLocation();
  const [collapsed, setCollapsed] = React.useState(window.innerWidth < 720);
  const page =
    groups
      .flatMap((g) => g.items)
      .find((i) => i[1] === location.pathname)?.[0] ?? "Game session";
  return (
    <div
      className={`app ${dark ? "dark" : "light"} ${collapsed ? "collapsed" : ""}`}
    >
      {!collapsed && (
        <button
          className="mobile-nav-scrim"
          aria-label="Close navigation"
          onClick={() => setCollapsed(true)}
        />
      )}
      <aside
        className="sidebar"
        onClick={(e) => {
          if (window.innerWidth < 720 && (e.target as HTMLElement).closest("a"))
            setCollapsed(true);
        }}
      >
        <Link to="/dashboard" className="brand">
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
            <small>GOOD TIMES, TOGETHER.</small>
          </span>
        </Link>
        <div className="workspace-label">
          <span className="workspace-icon">G</span>
          <span>
            Event workspace<small>Local edition</small>
          </span>
          <Badge>OFFLINE READY</Badge>
        </div>
        <nav>
          {groups.map((g) => (
            <div className="nav-group" key={g.label}>
              <div className="nav-label">{g.label}</div>
              {g.items.map(([label, url, Icon]) => (
                <NavLink key={String(url)} to={url as string}>
                  <Icon size={18} />
                  <span>{label as string}</span>
                  {url === "/live" && <span className="live-dot" />}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Sparkles size={17} />
          <div>
            Made for the moments<small>that bring people together.</small>
          </div>
        </div>
      </aside>
      <div className="main-wrap">
        <header className="topbar">
          <div>
            <button
              className="bare"
              aria-label="Toggle sidebar"
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeftClose size={19} />
            </button>
            <span className="breadcrumb">
              Workspace <span>/</span> <strong>{page as string}</strong>
            </span>
          </div>
          <div className="topbar-right">
            <span className="local-status">
              <Radio size={14} /> Local workspace
            </span>
            <button
              className="bare"
              onClick={toggle}
              aria-label="Toggle color theme"
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link
              className="bare"
              aria-label="Setup help"
              to="/settings/system"
            >
              <CircleHelp size={19} />
            </Link>
            <span className="host-avatar">GH</span>
          </div>
        </header>
        <main>
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>GameHub · Built for real-world connection</span>
          <span>Local-first. No accounts. Just play.</span>
        </footer>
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
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="games" element={<GameLibrary />} />
              <Route path="players" element={<Players />} />
              <Route path="teams" element={<Teams />} />
              <Route path="questions" element={<Questions />} />
              <Route path="question-packs" element={<Packs />} />
              <Route path="media" element={<Media />} />
              <Route path="categories" element={<Categories />} />
              <Route path="events" element={<Events />} />
              <Route path="player-picker" element={<Picker />} />
              <Route path="history" element={<Reports mode="history" />} />
              <Route
                path="leaderboard"
                element={<Reports mode="leaderboard" />}
              />
              <Route
                path="reports/participation"
                element={<Reports mode="participation" />}
              />
              <Route path="settings/:section" element={<SettingsPage />} />
              <Route path="games/:gameId/configure" element={<Configure />} />
              <Route path="play/:sessionId" element={<Host />} />
              <Route path="live" element={<LiveSessions />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
