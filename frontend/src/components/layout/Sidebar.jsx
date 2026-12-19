import {
  Activity,
  PlusCircle,
  Layers,
  Network,
  ShieldCheck,
  FileText,
  Fingerprint,
} from "lucide-react";

import { NavLink } from "react-router-dom";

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

export default function Sidebar() {
  return (
    <aside className="sidebar">

      <div className="sidebar-logo">
        <Fingerprint size={24} />
      </div>

      <nav className="sidebar-navigation">

        {navigation.map((item) => {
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
        <span className="sidebar-version">v0.1.0</span>
      </div>

    </aside>
  );
}