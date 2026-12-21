import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ModelInspection from "./pages/ModelInspection";
import Sidebar from "./components/layout/Sidebar";
import Overview from "./pages/Overview";
import NewAudit from "./pages/NewAudit";
import StaticAnalysis from "./pages/StaticAnalysis";
import ActivationAnalysis from "./pages/ActivationAnalysis";
import BehavioralAnalysis from "./pages/BehavioralAnalysis";
import TriggerAnalysis from "./pages/TriggerAnalysis";
import Reports from "./pages/Reports";
import AuditSelector from "./components/common/AuditSelector";
import { AuditSelectionProvider } from "./context/AuditSelectionContext";
import AuthGate from "./components/auth/AuthGate";
import DemoBanner from "./components/common/DemoBanner";
import { DEMO_MODE } from "./services/api";

function AppLayout() {
  return (
    <div className="app-shell">
      <Sidebar />

      <div className="main-content">
        <DemoBanner />

        <header className="topbar">
          <div className="topbar-left">
            <span className="topbar-brand">MODELAUDIT</span>
            <span className="topbar-divider">/</span>
            <span>Model Security Research</span>
          </div>

          <div className="topbar-right">
            <AuditSelector />
            <span className="engine-indicator" />
            {DEMO_MODE ? "ENGINE · DEMO" : "ENGINE · LOCAL"}
          </div>
        </header>

        <Routes>

          <Route path="/reports" element={<Reports />} />
          
          {/* The read-only demo cannot run audits. */}
          <Route
            path="/new-audit"
            element={DEMO_MODE ? <Navigate to="/" replace /> : <NewAudit />}
          />

          <Route
            path="/triggers"
            element={<TriggerAnalysis />}
          />

          <Route
            path="/behavioral"
            element={<BehavioralAnalysis />}
          />

          <Route
            path="/activation-analysis"
            element={<ActivationAnalysis />}
          />

          <Route
            path="/static-analysis"
            element={<StaticAnalysis />}
          />
          
          <Route
            path="/inspection"
            element={<ModelInspection />}
          />

          <Route path="/" element={<Overview />} />

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />
        </Routes>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthGate>
      <BrowserRouter>
        <AuditSelectionProvider>
          <AppLayout />
        </AuditSelectionProvider>
      </BrowserRouter>
    </AuthGate>
  );
}