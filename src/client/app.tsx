import { useEffect } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { AppNav, reportLocation, type AppNavItem } from "@clawnify/app/client";
import { DisputeList } from "./components/dispute-list";
import { DisputeDetail } from "./components/dispute-detail";
import { SettingsPanel, StatsPanel } from "./components/settings-stats";
import { WarningList } from "./components/warning-list";

// One definition of the navigation. <AppNav> paints it as this app's own
// sidebar when opened directly, and hands it to the Clawnify dashboard's
// sidebar when embedded there.
const NAV: AppNavItem[] = [
  // The app opens on the dispute queue. This hidden item is what the app's
  // name opens (the brand row standalone, the app's row in the dashboard).
  { id: "home", label: "Disputes", href: "/", home: true },
  { id: "disputes", label: "Disputes", icon: "inbox", href: "/" },
  { id: "warnings", label: "Fraud warnings", icon: "bell", href: "/warnings" },
  { id: "performance", label: "Performance", icon: "bar-chart-3", href: "/performance" },
  { id: "settings", label: "Settings", icon: "settings", href: "/settings" },
];

function activeSection(pathname: string): string {
  const section = pathname.split("/")[1];
  return section === "warnings" || section === "performance" || section === "settings" ? section : "disputes";
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();

  // Report every route, including the open dispute, so a reload of the
  // dashboard reopens the same screen.
  useEffect(() => {
    reportLocation(location.pathname + location.search);
  }, [location.pathname, location.search]);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* One <AppNav>: inside Clawnify the dashboard draws these sections in
          its sidebar, and anywhere else the app's own sidebar. */}
      <AppNav
        title="OpenDisputes"
        icon="inbox"
        groups={[{ items: NAV }]}
        active={activeSection(location.pathname)}
        onNavigate={(item) => navigate(item.href!)}
      />

      <main className="min-w-0 flex-1">
        <Routes>
          <Route path="/" element={<DisputeList />} />
          <Route path="/disputes/:id" element={<DisputeDetail />} />
          <Route path="/warnings" element={<WarningList />} />
          <Route path="/performance" element={<StatsPanel />} />
          <Route path="/settings" element={<SettingsPanel />} />
        </Routes>
      </main>
    </div>
  );
}
