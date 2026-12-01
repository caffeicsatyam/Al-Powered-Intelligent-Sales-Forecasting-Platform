import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Mail,
  MessagesSquare,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { getApiErrorMessage } from "../api/client";
import { getLeads } from "../api/leads";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "./ToastProvider";
import { WorkspaceProvider, useWorkspace } from "../workspace/WorkspaceContext";
import type { Lead } from "../types/lead";

const navigation = [
  { to: "/leads", label: "Leads", icon: UsersRound },
  { to: "/outreach", label: "Outreach", icon: Mail },
  { to: "/conversations", label: "Conversations", icon: MessagesSquare },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
];

function WorkspaceFrame() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const { selectedLeadId, setSelectedLeadId } = useWorkspace();
  const [leads, setLeads] = useState<Lead[]>([]);

  useEffect(() => {
    let active = true;
    getLeads()
      .then((items) => {
        if (!active) return;
        setLeads(items);
        setSelectedLeadId((current) =>
          current !== null && items.some((lead) => lead.id === current)
            ? current
            : items[0]?.id ?? null,
        );
      })
      .catch((error: unknown) => {
        if (active) notify(`Could not load leads: ${getApiErrorMessage(error)}`);
      });
    return () => {
      active = false;
    };
  }, [notify, setSelectedLeadId]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-200">
              <Sparkles className="h-5 w-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <p className="font-bold leading-5 tracking-tight text-slate-900">SalesGenie AI</p>
              <p className="text-xs text-slate-500">Sales intelligence workspace</p>
            </div>
          </div>
          <div className="order-3 w-full sm:order-none sm:w-56">
            <label className="block text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
              <span className="mb-1.5 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-indigo-500" />
                Active lead
              </span>
              <select
                className="form-input min-h-10"
                aria-label="Select active lead"
                value={selectedLeadId ?? ""}
                onChange={(event) =>
                  setSelectedLeadId(
                    event.target.value ? Number(event.target.value) : null,
                  )
                }
              >
                {!leads.length && <option value="">No leads yet</option>}
                {leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.company_name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <span className="hidden max-w-48 truncate text-sm text-slate-600 md:inline">
              {user?.email}
            </span>
            <button className="secondary-button min-h-11 px-3 sm:px-4" onClick={logout}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
              <span className="sr-only sm:hidden">Sign out</span>
            </button>
          </div>
        </div>
        <nav
          className="no-scrollbar mx-auto flex max-w-[1600px] gap-1 overflow-x-auto px-4 sm:px-6 lg:px-8"
          aria-label="Main navigation"
        >
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end
              className={({ isActive }) => {
                const active =
                  isActive ||
                  (item.to === "/conversations" &&
                    location.pathname.endsWith("/conversations"));
                return (
                `group inline-flex min-h-12 shrink-0 items-center gap-2 border-b-2 px-3 pt-1 text-sm font-semibold transition sm:px-4 ${
                  active
                    ? "border-brand text-brand"
                    : "border-transparent text-slate-500 hover:border-slate-200 hover:text-slate-800"
                }`
                );
              }}
            >
              <item.icon className="h-4 w-4" strokeWidth={2} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <Outlet />
    </div>
  );
}

export default function WorkspaceLayout() {
  return (
    <WorkspaceProvider>
      <WorkspaceFrame />
    </WorkspaceProvider>
  );
}
