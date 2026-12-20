"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { canViewFinance, canViewPerformance, type SessionUser } from "@/lib/permissions";
import { FUNCTIONAL_ROLE_LABELS, roleLabel } from "@/lib/domain";
import { logout } from "@/app/actions/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { MusicToggle } from "@/components/music-toggle";
import { Wordmark } from "@/components/wordmark";

const RAIL_STORAGE_KEY = "mh.rail.collapsed";

const links = [
  { href: "/dashboard", label: "Founder Dashboard", ownerOnly: false, group: "Workspace", icon: "dashboard" },
  { href: "/profile", label: "My Profile", ownerOnly: false, group: "Workspace", icon: "profile" },
  { href: "/projects", label: "Projects", ownerOnly: false, group: "Workspace", icon: "projects" },
  { href: "/tasks", label: "Tasks", ownerOnly: false, group: "Workspace", icon: "tasks" },
  { href: "/sales/inquiries", label: "New Opportunity", ownerOnly: false, group: "Business", icon: "opportunity" },
  { href: "/clients", label: "Clients", ownerOnly: false, group: "Business", icon: "clients" },
  { href: "/finance", label: "Finance", ownerOnly: false, group: "Business", icon: "finance" },
  { href: "/marketing", label: "Marketing", ownerOnly: false, group: "Business", icon: "marketing" },
  { href: "/collective", label: "MH Network", ownerOnly: false, group: "Business", icon: "network" },
  { href: "/reports", label: "Reports", ownerOnly: false, group: "Business", icon: "reports" },
  { href: "/people", label: "Team", ownerOnly: true, group: "Studio", icon: "team" },
  { href: "/teams", label: "Lanes & Teams", ownerOnly: true, group: "Studio", icon: "lanes" },
];

/** Simple 24px outline icons (stroke follows the text color). */
const ICON_PATHS: Record<string, React.ReactNode> = {
  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  projects: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  tasks: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),
  opportunity: (
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" />
    </>
  ),
  clients: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-4h4v4" />
    </>
  ),
  finance: (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  marketing: (
    <>
      <path d="M3 10v4a1 1 0 0 0 1 1h3l8 4V5L7 9H4a1 1 0 0 0-1 1z" />
      <path d="M19 9a4 4 0 0 1 0 6" />
    </>
  ),
  network: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  reports: (
    <>
      <path d="M3 3v18h18" />
      <path d="M8 17v-5M13 17V8M18 17v-9" />
    </>
  ),
  team: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" />
    </>
  ),
  lanes: (
    <>
      <path d="m12 3 9 5-9 5-9-5z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
};

function NavIcon({ name }: { name: string }) {
  return (
    <svg
      className="rail-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function identityLabel(user: SessionUser) {
  if (user.title?.trim()) return user.title.trim();
  const functional = user.functionalRoles?.[0];
  if (functional) return FUNCTIONAL_ROLE_LABELS[functional];
  return roleLabel(user.role);
}

export function Rail({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(RAIL_STORAGE_KEY);
      if (stored === "1") setCollapsed(true);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const shell = document.querySelector(".shell");
    if (!shell) return;
    shell.classList.toggle("rail-collapsed", collapsed);
    try {
      window.localStorage.setItem(RAIL_STORAGE_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  const visible = links.filter((link) => {
    if (link.href === "/finance") return canViewFinance(user);
    if (link.href === "/reports") return canViewPerformance(user);
    return !link.ownerOnly || user.role === "owner";
  });

  return (
    <aside className="rail" id="app-rail">
      <div className="rail-brand">
        <div className="rail-brand-row">
          <p className="brand-kicker">Studio OS · live</p>
          <button
            type="button"
            className="rail-collapse"
            aria-expanded={!collapsed}
            aria-controls="app-rail"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed((value) => !value)}
          >
            <span aria-hidden="true">{collapsed ? "»" : "«"}</span>
          </button>
        </div>
        <Wordmark href="/dashboard" className="brand" />
      </div>

      <nav className="rail-nav" aria-label="Main">
        {[...new Set(visible.map((link) => link.group))].map((group) => (
          <div key={group} className="rail-group">
            <p className="rail-section">{group}</p>
            {visible
              .filter((link) => link.group === group)
              .map((link) => {
                const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={active ? "rail-link active" : "rail-link"}
                    aria-current={active ? "page" : undefined}
                    aria-label={link.label}
                    title={link.label}
                  >
                    <NavIcon name={link.icon} />
                    <span className="rail-label">{link.label}</span>
                  </Link>
                );
              })}
          </div>
        ))}
      </nav>

      <div className="rail-user">
        <span className="avatar" aria-hidden="true">{initials(user.name)}</span>
        <div className="rail-user-meta">
          <strong>{user.name}</strong>
          <span>{identityLabel(user)}</span>
        </div>
        <div className="rail-foot">
          <ThemeToggle />
          <MusicToggle />
          <form action={logout}>
            <button className="btn btn-rail" type="submit">Sign out</button>
          </form>
        </div>
      </div>
    </aside>
  );
}
