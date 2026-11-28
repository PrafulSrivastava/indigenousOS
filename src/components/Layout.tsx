import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Archive,
  BarChart3,
  ClipboardList,
  Cpu,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  SlidersHorizontal,
  Store,
  WifiOff,
  X,
} from "lucide-react";
import { getModelConfig, getModelMode } from "../lib/model/client";
import { ISLAND_LABELS } from "../lib/db/index";
import type { Island, Locale, UserRole } from "../lib/model/types";
import { useSettings } from "./SettingsContext";

const ROLE_LABELS: Record<UserRole, string> = {
  field_worker: "Field worker (CHO / ANM)",
  council_volunteer: "Council volunteer",
  medical_officer: "Medical officer",
  other: "Other",
};

const ISLAND_KEYS = Object.keys(ISLAND_LABELS) as Island[];

export function Layout() {
  const { settings, updateSettings, isOffline, pretendOffline, setPretendOffline } =
    useSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const location = useLocation();

  const modelMode = getModelMode();
  const modelConfig = getModelConfig();
  const isIntakeActive =
    location.pathname === "/" || location.pathname === "/intake";

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <NavLink to="/intake" className="brand-link" aria-label="Tribal OS home">
            <span className="brand-icon" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
                <rect x="1" y="1" width="5" height="5" rx="1" />
                <rect x="8" y="1" width="5" height="5" rx="1" />
                <rect x="1" y="8" width="5" height="5" rx="1" />
                <rect x="8" y="8" width="5" height="5" rx="1" />
              </svg>
            </span>
            <span className="brand-title">Tribal OS</span>
          </NavLink>

          <div className="header-status-group">
            <span
              className="chip chip-neutral"
              title={
                modelMode === "local"
                  ? `Local endpoint: ${modelConfig.url} (${modelConfig.name})`
                  : "In-browser mock meaning extractor"
              }
            >
              <Cpu size={12} strokeWidth={1.5} aria-hidden="true" />
              Model: {modelMode}
            </span>

            <span
              className={`chip ${isOffline ? "chip-low" : "chip-neutral"}`}
              role="status"
              aria-live="polite"
            >
              <span
                className={`status-dot ${
                  isOffline ? "status-dot-offline" : "status-dot-online"
                }`}
                aria-hidden="true"
              />
              {isOffline ? "Offline" : "Online"}
            </span>

            <button
              type="button"
              className={`pretend-toggle ${
                pretendOffline ? "pretend-toggle-active" : ""
              }`}
              onClick={() => setPretendOffline(!pretendOffline)}
              aria-pressed={pretendOffline}
              title="Simulate offline status for demo"
            >
              <WifiOff size={12} strokeWidth={1.5} aria-hidden="true" />
              {pretendOffline ? "Pretend offline: on" : "Pretend offline"}
            </button>

            <button
              type="button"
              className={`btn btn-sm ${
                settingsOpen ? "btn-highlight" : "btn-secondary"
              }`}
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-expanded={settingsOpen}
              aria-controls="settings-panel"
            >
              <SlidersHorizontal size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>{ISLAND_LABELS[settings.island]}</span>
            </button>
          </div>
        </div>

        {settingsOpen && (
          <div id="settings-panel" className="settings-drawer">
            <div className="settings-drawer-inner">
              <div className="settings-header">
                <span className="t-mono-12uc">Field context settings (saved offline)</span>
                <button
                  type="button"
                  className="btn btn-xs btn-secondary"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Close settings"
                >
                  <X size={14} strokeWidth={1.5} aria-hidden="true" />
                  Close
                </button>
              </div>

              <div className="settings-grid">
                <label className="field">
                  <span className="field-label">Island</span>
                  <select
                    className="select select-sm"
                    value={settings.island}
                    onChange={(e) =>
                      void updateSettings({ island: e.target.value as Island })
                    }
                  >
                    {ISLAND_KEYS.map((key) => (
                      <option key={key} value={key}>
                        {ISLAND_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span className="field-label">Village</span>
                  <input
                    type="text"
                    className="input input-sm"
                    value={settings.village}
                    placeholder="e.g. Mus, Malacca"
                    onChange={(e) =>
                      void updateSettings({ village: e.target.value })
                    }
                  />
                </label>

                <label className="field">
                  <span className="field-label">Role</span>
                  <select
                    className="select select-sm"
                    value={settings.role}
                    onChange={(e) =>
                      void updateSettings({ role: e.target.value as UserRole })
                    }
                  >
                    {(Object.keys(ROLE_LABELS) as UserRole[]).map((roleKey) => (
                      <option key={roleKey} value={roleKey}>
                        {ROLE_LABELS[roleKey]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  <span className="field-label">Locale (Speech / Input)</span>
                  <select
                    className="select select-sm"
                    value={settings.locale}
                    onChange={(e) =>
                      void updateSettings({ locale: e.target.value as Locale })
                    }
                  >
                    <option value="en">English (en-IN)</option>
                    <option value="hi">Hindi (hi-IN)</option>
                    <option value="ncb">Nicobarese (ncb → EN)</option>
                  </select>
                </label>
              </div>
            </div>
          </div>
        )}

        <nav className="app-nav" aria-label="Primary navigation">
          <div className="app-nav-inner">
            <NavLink
              to="/intake"
              className={`tab nav-tab ${
                isIntakeActive ? "tab-selected" : "tab-default"
              }`}
            >
              <ClipboardList size={16} strokeWidth={1.5} aria-hidden="true" />
              Intake
            </NavLink>

            <NavLink
              to="/announcer"
              className={({ isActive }) =>
                `tab nav-tab ${isActive ? "tab-selected" : "tab-default"}`
              }
            >
              <Megaphone size={16} strokeWidth={1.5} aria-hidden="true" />
              Announcer
            </NavLink>

            <NavLink
              to="/archive"
              className={({ isActive }) =>
                `tab nav-tab ${isActive ? "tab-selected" : "tab-default"}`
              }
            >
              <Archive size={16} strokeWidth={1.5} aria-hidden="true" />
              Archive
            </NavLink>

            <NavLink
              to="/learn"
              className={({ isActive }) =>
                `tab nav-tab ${isActive ? "tab-selected" : "tab-default"}`
              }
            >
              <GraduationCap size={16} strokeWidth={1.5} aria-hidden="true" />
              Learn
            </NavLink>

            <NavLink
              to="/marketplace"
              className={({ isActive }) =>
                `tab nav-tab ${isActive ? "tab-selected" : "tab-default"}`
              }
            >
              <Store size={16} strokeWidth={1.5} aria-hidden="true" />
              Market
            </NavLink>

            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `tab nav-tab ${isActive ? "tab-selected" : "tab-default"}`
              }
            >
              <LayoutDashboard size={16} strokeWidth={1.5} aria-hidden="true" />
              Dashboard
            </NavLink>

            <NavLink
              to="/eval"
              className={({ isActive }) =>
                `tab nav-tab ${isActive ? "tab-selected" : "tab-default"}`
              }
            >
              <BarChart3 size={16} strokeWidth={1.5} aria-hidden="true" />
              Eval
            </NavLink>
          </div>
        </nav>
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <footer className="app-footer">
        <div className="app-footer-inner">
          <span className="t-sans-12">
            Demo. Not a medical device. Not official early warning. Synthetic or
            published stand-in data only.
          </span>
          <span className="t-mono-12uc">Nicobar Islands · Offline-first</span>
        </div>
      </footer>
    </div>
  );
}
