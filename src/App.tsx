import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { SettingsProvider } from "./components/SettingsContext";
import { AnnouncerPage } from "./pages/AnnouncerPage";
import { ArchivePage } from "./pages/ArchivePage";
import { DashboardPage } from "./pages/DashboardPage";
import { EvalPage } from "./pages/EvalPage";
import { IntakePage } from "./pages/IntakePage";
import { LearnPage } from "./pages/LearnPage";
import { MarketplacePage } from "./pages/MarketplacePage";

export function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<IntakePage />} />
            <Route path="/intake" element={<IntakePage />} />
            <Route path="/announcer" element={<AnnouncerPage />} />
            <Route path="/archive" element={<ArchivePage />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/marketplace" element={<MarketplacePage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/eval" element={<EvalPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </SettingsProvider>
  );
}

export default App;
