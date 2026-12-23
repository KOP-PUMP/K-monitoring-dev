import * as React from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Database,
  Home,
  LineChart,
  LogOut,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Waves,
  X,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/theme/ThemeProvider";
import { PumpStatusBadge } from "@/components/table/PumpStatusBadge";
import { getPumpDetail } from "@/api/pump/pump";
import { canAccess, getCurrentUserRole } from "@/lib/permissions";
import { useGetMyProfile } from "@/hook/users/users";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ menu definition (one place) */

type NavItem = {
  to: string;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Other paths that belong to this item (edit pages etc.). */
  match?: string[];
};
type NavSection = {
  key: string;
  label?: string;
  icon?: React.ComponentType<{ className?: string }>;
  /** Permission key from lib/permissions. */
  permission: string;
  /** Folds away; opens by itself when you are on one of its pages. */
  collapsible?: boolean;
  items: NavItem[];
};

const NAV_SECTIONS: NavSection[] = [
  { key: "home", permission: "dashboard", items: [{ to: "/dashboard", label: "Dashboard", icon: Home, match: ["/"] }] },
  {
    key: "pumps",
    label: "Pumps",
    permission: "pumps",
    items: [
      {
        to: "/pump/total_pump",
        label: "Total Pumps",
        icon: Package,
        match: ["/pump/pump_detail", "/pump/pump_detail_edit", "/pump/detail", "/pump/engineering", "/analytic/report", "/analytic/report_edit", "/analytic/engineering"],
      },
      // Concept page with sample data, for customer demos.
      { to: "/pump/maintenance_plan", label: "Maintenance Plan", icon: CalendarDays },
    ],
  },
  {
    key: "analytics",
    label: "Analytics",
    permission: "analytics",
    items: [
      { to: "/analytic/factory_curve", label: "Factory Curve", icon: LineChart, match: ["/analytic/$model"] },
      { to: "/analytic/factory_curve_analyze", label: "Curve Analyze", icon: Activity },
      { to: "/analytic/vibration_analyze", label: "Vibration Analyze", icon: Waves },
    ],
  },
  { key: "customers", label: "Customers", permission: "customer", items: [{ to: "/customers", label: "Customers", icon: Users }] },
  {
    key: "data",
    label: "Data",
    icon: Database,
    permission: "data_table",
    collapsible: true,
    items: [
      { to: "/pump/pump_detail_lov_list", label: "Pump Data", match: ["/pump/pump_detail_lov_edit"] },
      { to: "/pump/motor_lov_list", label: "Motor Data", match: ["/pump/motor_lov_edit"] },
      { to: "/pump/material_lov_list", label: "Material Data", match: ["/pump/material_lov_edit"] },
      { to: "/pump/shaft_seal_lov_list", label: "Shaft/Seal Data", match: ["/pump/shaft_seal_lov_edit"] },
      { to: "/pump/media_lov_list", label: "Media Data", match: ["/pump/media_lov_edit"] },
      { to: "/pump/unit_list", label: "Units", match: ["/pump/unit_edit"] },
      { to: "/pump/lov_list", label: "List of Values", match: ["/pump/lov_edit", "/pump/list_edit"] },
    ],
  },
  {
    key: "admin",
    label: "Admin",
    icon: ShieldCheck,
    permission: "users_manage",
    collapsible: true,
    items: [
      { to: "/users/company_list", label: "Companies", match: ["/users/company_edit", "/users/contact_list"] },
      { to: "/users/pec_user_list", label: "PEC Members", match: ["/users/pec_user_edit"] },
      { to: "/users/customer_list", label: "Customer Users", match: ["/users/customer_user_list", "/users/customer_user_edit"] },
      { to: "/users/create_user", label: "Create User" },
    ],
  },
];

const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
const isActive = (item: NavItem, path: string) => [item.to, ...(item.match ?? [])].some((p) => clean(p) === clean(path));

/** Sections and items the current user may see. */
function useVisibleSections() {
  const role = getCurrentUserRole();
  return React.useMemo(() => NAV_SECTIONS.filter((s) => canAccess(s.permission, role)), [role]);
}

/* ------------------------------------------------------------------ breadcrumb */

const DETAIL_LABELS: Record<string, string> = {
  "/pump/pump_detail": "Pump detail",
  "/pump/pump_detail_edit": "Edit pump",
  "/pump/detail": "Add pump",
  "/analytic/report": "Reports",
  "/analytic/report_edit": "Edit report",
  "/pump/engineering": "Engineering",
  "/analytic/engineering": "Engineering",
  "/settings": "Settings",
};

export function useBreadcrumb(): string[] {
  const path = useRouterState({ select: (s) => s.location.pathname });
  for (const s of NAV_SECTIONS) {
    for (const it of s.items) {
      if (!isActive(it, path)) continue;
      const trail = s.label && s.label !== it.label ? [s.label, it.label] : [it.label];
      if (clean(path) !== clean(it.to)) trail.push(DETAIL_LABELS[clean(path)] ?? (/_edit$/.test(path) ? "Edit" : "Detail"));
      return trail;
    }
  }
  return [DETAIL_LABELS[clean(path)] ?? ""].filter(Boolean);
}

/* ------------------------------------------------------------------ sidebar */

export function AppSidebar({
  rail = false,
  onToggleRail,
  onNavigate,
  onLogout,
  closeIcon,
}: {
  /** Icons only. */
  rail?: boolean;
  onToggleRail?: () => void;
  /** Called after a link is clicked (tablet: close the menu). */
  onNavigate?: () => void;
  onLogout: () => void;
  /** Tablet slide-over: show × instead of the collapse button. */
  closeIcon?: boolean;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const sections = useVisibleSections();
  const activeSection = sections.find((s) => s.items.some((it) => isActive(it, path)))?.key;

  // Folding sections: remember what the user opened; the section of the current page always opens.
  const [open, setOpen] = React.useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem("nav_open") || "{}");
    } catch {
      return {};
    }
  });
  React.useEffect(() => {
    if (activeSection && open[activeSection] === false) setOpen((o) => ({ ...o, [activeSection]: true }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection]);
  React.useEffect(() => {
    try {
      localStorage.setItem("nav_open", JSON.stringify(open));
    } catch {
      /* ignore */
    }
  }, [open]);
  const isOpen = (s: NavSection) => !s.collapsible || (open[s.key] ?? s.key === activeSection);

  return (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex h-14 shrink-0 items-center border-b border-border/70 lg:h-[60px]",
          rail ? "justify-center px-2" : "justify-between px-4",
        )}
      >
        <Link to="/dashboard" onClick={onNavigate} className="flex min-w-0 items-center gap-2 font-bold text-primary" title="K-Monitoring">
          <img src="/K-MONITORING-LOGO-WEB.png" alt="" className="h-6 w-6 shrink-0" />
          {!rail && <span className="truncate">K-Monitoring</span>}
        </Link>
        {!rail && onToggleRail && (
          <button
            type="button"
            onClick={onToggleRail}
            aria-label={closeIcon ? "Close menu" : "Collapse sidebar"}
            title={closeIcon ? "Close menu" : "Collapse sidebar"}
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {closeIcon ? <X className="h-4 w-4" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          </button>
        )}
      </div>

      <nav aria-label="Main" className={cn("flex-1 overflow-y-auto py-2 text-sm", rail ? "px-2" : "px-2.5")}>
        {rail && onToggleRail && (
          <button
            type="button"
            onClick={onToggleRail}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="mb-1 flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <PanelLeftOpen className="h-[18px] w-[18px]" />
          </button>
        )}
        {sections.map((s, si) => {
          if (rail) {
            const SecIcon = s.icon;
            return (
              <div key={s.key} className={cn(si > 0 && s.label && "mt-1 border-t border-border/60 pt-1")}>
                {s.collapsible && SecIcon ? (
                  <RailGroup section={s} path={path} onNavigate={onNavigate} />
                ) : (
                  s.items.map((it) => <RailLink key={it.to} item={it} active={isActive(it, path)} onNavigate={onNavigate} />)
                )}
              </div>
            );
          }
          const SecIcon = s.icon;
          const expanded = isOpen(s);
          return (
            <div key={s.key}>
              {s.label &&
                (s.collapsible ? (
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen((o) => ({ ...o, [s.key]: !expanded }))}
                    className="mt-2 flex w-full items-center gap-2 rounded-md px-3 pb-1.5 pt-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70 hover:text-foreground"
                  >
                    {SecIcon && <SecIcon className="h-3.5 w-3.5" />}
                    <span className="flex-1 text-left">{s.label}</span>
                    {expanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  </button>
                ) : (
                  s.items.length > 1 || s.items[0].label !== s.label ? (
                    <div className="mt-2 px-3 pb-1.5 pt-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">
                      {s.label}
                    </div>
                  ) : (
                    <div className="mt-2" />
                  )
                ))}
              {expanded &&
                s.items.map((it) => (
                  <NavLinkRow key={it.to} item={it} active={isActive(it, path)} indent={!!s.collapsible} onNavigate={onNavigate} />
                ))}
            </div>
          );
        })}
      </nav>

      <AccountCard rail={rail} onLogout={onLogout} onNavigate={onNavigate} />
    </div>
  );
}

function NavLinkRow({ item, active, indent, onNavigate }: { item: NavItem; active: boolean; indent: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex h-9 items-center gap-2.5 rounded-lg pr-3 font-medium transition-colors",
        indent ? "pl-9" : "pl-3",
        active ? "bg-primary/10 font-semibold text-primary" : "text-foreground/75 hover:bg-muted hover:text-foreground",
      )}
    >
      {active && <span className="absolute inset-y-[7px] left-0 w-[3px] rounded-full bg-primary" />}
      {!indent && Icon && <Icon className="h-4 w-4 shrink-0" />}
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

function RailLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const Icon = item.icon ?? Package;
  return (
    <Link
      to={item.to}
      onClick={onNavigate}
      title={item.label}
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
      className={cn(
        "my-0.5 flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
        active ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="h-[18px] w-[18px]" />
    </Link>
  );
}

/** Icons-only mode: Data / Admin open a small menu beside the icon. */
function RailGroup({ section, path, onNavigate }: { section: NavSection; path: string; onNavigate?: () => void }) {
  const Icon = section.icon ?? Database;
  const active = section.items.some((it) => isActive(it, path));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={section.label}
          aria-label={section.label}
          className={cn(
            "my-0.5 flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
            active ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted hover:text-foreground",
          )}
        >
          <Icon className="h-[18px] w-[18px]" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="start" className="min-w-48">
        <DropdownMenuLabel>{section.label}</DropdownMenuLabel>
        {section.items.map((it) => (
          <DropdownMenuItem key={it.to} asChild>
            <Link to={it.to} onClick={onNavigate} className={cn(isActive(it, path) && "font-semibold text-primary")}>
              {it.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountCard({ rail, onLogout, onNavigate }: { rail: boolean; onLogout: () => void; onNavigate?: () => void }) {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const role = getCurrentUserRole() ?? "";
  const email = React.useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}")?.user?.user_email ?? "";
    } catch {
      return "";
    }
  }, []);
  // Name (EN) from the user's own profile (same data as Settings → My profile); falls back to the email.
  const me = useGetMyProfile().data as { user_name?: string | null; user_username?: string } | undefined;
  const name = me?.user_name?.trim() || me?.user_username || (email ? email.split("@")[0] : "Account");
  const words = name.split(/\s+/).filter(Boolean);
  const initials =
    (words.length > 1 ? words[0][0] + words[1][0] : name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2)).toUpperCase() || "?";
  const dark = theme === "dark";

  return (
    <div className={cn("shrink-0 border-t border-border/70", rail ? "flex justify-center py-2" : "p-2")}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            title={rail ? `${name} · ${role}${email ? ` · ${email}` : ""}` : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-lg text-left hover:bg-muted",
              rail ? "h-10 w-10 justify-center" : "w-full px-2 py-2",
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              {initials}
            </span>
            {!rail && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-semibold text-foreground">{name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {role}
                    {email && ` · ${email}`}
                  </span>
                </span>
                <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side={rail ? "right" : "top"} align={rail ? "end" : "start"} className="w-56">
          <DropdownMenuLabel className="font-normal">
            <div className="truncate text-sm font-semibold">{email || name}</div>
            <div className="text-xs text-muted-foreground">{role}</div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              onNavigate?.();
              navigate({ to: "/settings" });
            }}
          >
            <Settings className="mr-2 h-4 w-4" /> Settings
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={(e) => e.preventDefault()} onClick={() => setTheme(dark ? "light" : "dark")}>
            {dark ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
            {dark ? "Light mode" : "Dark mode"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onLogout} className="text-destructive focus:text-destructive">
            <LogOut className="mr-2 h-4 w-4" /> Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/* ------------------------------------------------------------------ pump search (header) */

type PumpRow = {
  pump_id: string;
  pump_code_name?: string | null;
  tag_no?: string | null;
  serial_no?: string | null;
  company_code?: string | null;
  company_name_en?: string | null;
  location?: string | null;
  pump_status?: string | null;
};

/** Search pumps by name, tag, serial or customer; Enter / click opens the pump's detail page. Ctrl K focuses it. */
export function PumpSearch({ compact = false }: { compact?: boolean }) {
  const navigate = useNavigate();
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [wanted, setWanted] = React.useState(false); // load the list only once the box is used
  const [focus, setFocus] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const pumps = useQuery<PumpRow[]>({
    queryKey: ["pump", "pump_detail", null],
    queryFn: () => getPumpDetail(null),
    enabled: wanted,
  });

  // Ctrl/Cmd + K
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // Close when clicking elsewhere
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = pumps.data ?? [];
    const hay = (p: PumpRow) =>
      [p.pump_code_name, p.tag_no, p.serial_no, p.company_code, p.company_name_en, p.location].join(" ").toLowerCase();
    return (q ? rows.filter((p) => hay(p).includes(q)) : rows).slice(0, 8);
  }, [pumps.data, query]);
  React.useEffect(() => setFocus(0), [query]);

  const go = (p: PumpRow) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    navigate({ to: "/pump/pump_detail", search: { id: p.pump_id } as never });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setOpen(false);
      inputRef.current?.blur();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setFocus((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocus((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[focus]) {
      e.preventDefault();
      go(results[focus]);
    }
  };

  return (
    <div ref={boxRef} className={cn("relative", compact ? "w-full max-w-[260px]" : "w-full max-w-[360px]")}>
      <div className="flex h-9 items-center gap-2 rounded-lg border border-border/70 bg-card pl-3 pr-1.5 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-label="Search pumps"
          placeholder={compact ? "Search pumps…" : "Search pump, tag, customer…"}
          value={query}
          onFocus={() => {
            setWanted(true);
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/60 [&::-webkit-search-cancel-button]:hidden"
        />
        {!compact && (
          <kbd className="hidden shrink-0 rounded border border-b-2 border-border/80 px-1.5 font-mono text-[10.5px] text-muted-foreground sm:inline-block">
            Ctrl K
          </kbd>
        )}
      </div>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Pumps"
          className="absolute right-0 top-full z-50 mt-1.5 w-[min(420px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border/70 bg-card p-1.5 text-foreground shadow-[0_12px_32px_rgba(15,23,42,0.16)]"
        >
          {pumps.isLoading && <p className="px-3 py-3 text-sm text-muted-foreground">Loading pumps…</p>}
          {pumps.isError && <p className="px-3 py-3 text-sm text-destructive">Couldn’t load pumps.</p>}
          {!pumps.isLoading && !pumps.isError && results.length === 0 && (
            <p className="px-3 py-3 text-sm text-muted-foreground">{query ? <>No pump matches “{query.trim()}”.</> : "No pumps yet."}</p>
          )}
          {!query && results.length > 0 && (
            <div className="px-3 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/70">Pumps</div>
          )}
          {results.map((p, i) => (
            <button
              key={p.pump_id}
              type="button"
              role="option"
              aria-selected={i === focus}
              onMouseMove={() => setFocus(i)}
              onClick={() => go(p)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left",
                i === focus ? "bg-primary/10" : "hover:bg-muted/60",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{p.pump_code_name || "Unnamed pump"}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[p.tag_no && `Tag ${p.tag_no}`, p.company_name_en || p.company_code, p.location].filter(Boolean).join(" · ")}
                </span>
              </span>
              {p.pump_status && <PumpStatusBadge status={p.pump_status} />}
            </button>
          ))}
          {results.length > 0 && (
            <div className="mt-1 border-t border-border/60 px-3 pt-1.5 text-[11px] text-muted-foreground">
              ↑ ↓ to move · Enter to open · Esc to close
            </div>
          )}
        </div>
      )}
    </div>
  );
}
