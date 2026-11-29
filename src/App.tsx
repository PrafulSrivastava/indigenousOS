import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { Layout } from "./components/Layout";
import { SettingsProvider } from "./components/SettingsContext";
import { HomePage } from "./pages/HomePage";

// One use case = one route = one lazily loaded screen, so only the task the
// person picked is loaded at a time.
const IntakePage = lazy(() =>
  import("./pages/IntakePage").then((m) => ({ default: m.IntakePage }))
);
const TranslatePage = lazy(() =>
  import("./pages/TranslatePage").then((m) => ({ default: m.TranslatePage }))
);
const AnnouncerPage = lazy(() =>
  import("./pages/AnnouncerPage").then((m) => ({ default: m.AnnouncerPage }))
);
const ArchivePage = lazy(() =>
  import("./pages/ArchivePage").then((m) => ({ default: m.ArchivePage }))
);
const WordsPage = lazy(() =>
  import("./pages/WordsPage").then((m) => ({ default: m.WordsPage }))
);
const LearnPage = lazy(() =>
  import("./pages/LearnPage").then((m) => ({ default: m.LearnPage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const MarketplacePage = lazy(() =>
  import("./pages/MarketplacePage").then((m) => ({ default: m.MarketplacePage }))
);
const EvalPage = lazy(() =>
  import("./pages/EvalPage").then((m) => ({ default: m.EvalPage }))
);

function Loading() {
  return (
    <div className="empty-state" role="status">
      Opening…
    </div>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/report"
                element={<IntakePage key="report" fixedDirection="to_mainland" />}
              />
              <Route
                path="/notice"
                element={<IntakePage key="notice" fixedDirection="to_tribe" />}
              />
              <Route path="/translate" element={<TranslatePage />} />
              <Route path="/alert" element={<AnnouncerPage />} />
              <Route path="/practice" element={<ArchivePage />} />
              <Route path="/words" element={<WordsPage />} />
              <Route path="/learn" element={<LearnPage />} />
              <Route path="/marketplace" element={<MarketplacePage />} />
              <Route path="/overview" element={<DashboardPage />} />
              <Route path="/model-check" element={<EvalPage />} />

              {/* Old addresses keep working */}
              <Route path="/translator" element={<Navigate to="/translate" replace />} />
              <Route path="/intake" element={<Navigate to="/report" replace />} />
              <Route path="/announcer" element={<Navigate to="/alert" replace />} />
              <Route path="/archive" element={<Navigate to="/practice" replace />} />
              <Route path="/dashboard" element={<Navigate to="/overview" replace />} />
              <Route path="/eval" element={<Navigate to="/model-check" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </SettingsProvider>
  );
}

export default App;
