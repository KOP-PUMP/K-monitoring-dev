import { createFileRoute, redirect, useNavigate, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import AuthService from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AppSidebar, PumpSearch, useBreadcrumb } from "@/components/layout/AppNav";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_auth")({
  beforeLoad: async ({ location }) => {
    const isAuthenticated = await AuthService.isAuthenticated();
    if (!isAuthenticated) {
      throw redirect({
        to: "/login",
        search: {
          redirect: location.href,
        },
      });
    }
  },
  component: Dashboard,
});

function Dashboard() {
  const navigate = useNavigate();
  const crumbs = useBreadcrumb();

  const queryClient = useQueryClient();
  const handleLogout = () => {
    AuthService.logout();
    queryClient.clear(); // don't show the previous user's data (name, lists) to the next one
    navigate({ to: "/login" });
  };

  // Desktop: full menu or icons only (remembered). Tablet: slide-over menu.
  const [rail, setRail] = useState(() => {
    try {
      return localStorage.getItem("nav_rail") === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("nav_rail", rail ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [rail]);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full bg-background text-primary">
      <aside
        className={cn(
          "hidden shrink-0 border-r border-border/70 bg-muted/40 transition-[width] duration-200 lg:block",
          rail ? "w-16" : "w-[248px]",
        )}
      >
        <div className="sticky top-0 h-screen">
          <AppSidebar rail={rail} onToggleRail={() => setRail((r) => !r)} onLogout={handleLogout} />
        </div>
      </aside>

      <div className="flex w-full min-w-0 max-w-full flex-col overflow-x-clip">
        <header className="flex h-14 items-center gap-3 border-b border-border/70 bg-card px-4 lg:h-[60px] lg:px-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="h-10 w-10 shrink-0 lg:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[300px] bg-muted p-0 text-foreground sm:max-w-[300px]">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <AppSidebar
                closeIcon
                onToggleRail={() => setMenuOpen(false)}
                onNavigate={() => setMenuOpen(false)}
                onLogout={handleLogout}
              />
            </SheetContent>
          </Sheet>

          <nav aria-label="Breadcrumb" className="min-w-0 flex-1 truncate text-sm">
            {crumbs.map((c, i) => (
              <span key={i}>
                {i > 0 && <span className="px-1.5 text-muted-foreground/50">/</span>}
                <span className={i === crumbs.length - 1 ? "font-semibold text-foreground" : "text-muted-foreground"}>{c}</span>
              </span>
            ))}
          </nav>

          <PumpSearch />
        </header>
        <main className="w-full min-w-0 flex flex-1 flex-col gap-4 p-4 lg:gap-6 lg:p-6 bg-white dark:bg-zinc-950">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
