import { useContext } from "react";

import {
  Activity,
  LogOut,
  PlusCircle,
  Layers,
  Network,
  ShieldCheck,
  FileText,
  Fingerprint,
} from "lucide-react";

import { NavLink } from "react-router-dom";

import { AuthContext } from "../../context/authContext";
import { DEMO_MODE } from "../../services/api";

const navigation = [
  {
    label: "Overview",
    path: "/",
    icon: Activity,
  },
  {
    label: "New Audit",
    path: "/new-audit",
    icon: PlusCircle,
  },
  {
    label: "Model Inspection",
    path: "/inspection",
    icon: Layers,
  },
  {
    label: "Static Analysis",
    path: "/static-analysis",
    icon: Fingerprint,
  },
  {
    label: "Activation Analysis",
    path: "/activation-analysis",
    icon: Network,
  },
  {
    label: "Behavioral Analysis",
    path: "/behavioral",
    icon: Activity,
  },
  {
    label: "Trigger Analysis",
    path: "/triggers",
    icon: ShieldCheck,
  },
  {
    label: "Reports",
    path: "/reports",
    icon: FileText,
  },
];

// The read-only demo cannot run audits, so New Audit is left out.
const visibleNavigation = DEMO_MODE
  ? navigation.filter((item) => item.path !== "/new-audit")
  : navigation;

export default function Sidebar() {
  const { authRequired, signOut } = useContext(AuthContext);

  return (
    <aside className="sidebar">

      <div className="sidebar-logo">
        <Fingerprint size={24} />
      </div>

      <nav className="sidebar-navigation">

        {visibleNavigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              title={item.label}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={20} strokeWidth={1.6} />
              <span className="sidebar-tooltip">
                {item.label}
              </span>
            </NavLink>
          );
        })}

      </nav>

      <div className="sidebar-bottom">
        {authRequired && (
          <button
            type="button"
            className="sidebar-link sidebar-signout"
            onClick={signOut}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={18} strokeWidth={1.6} />
            <span className="sidebar-tooltip">Sign out</span>
          </button>
        )}

        <span className="sidebar-version">{DEMO_MODE ? "DEMO" : "v0.1.0"}</span>
      </div>

    </aside>
  );
}