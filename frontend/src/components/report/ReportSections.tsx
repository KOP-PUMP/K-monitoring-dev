import * as React from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** White card for one report section; `id` is the anchor the section nav jumps to. */
export function ReportCard({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section
      id={id}
      className="scroll-mt-28 overflow-hidden rounded-xl border border-border/70 bg-card text-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
    >
      {children}
    </section>
  );
}

/** Numbered heading + body of a report section. */
export function ReportSection({
  number,
  title,
  description,
  children,
  className,
}: {
  number?: number;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-5 px-5 pb-6 pt-5 md:px-6", className)}>
      <div className="flex items-start gap-2.5">
        {number !== undefined && (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
            {number}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-base font-semibold leading-6">{title}</h3>
          {description && <p className="mt-0.5 text-[13px] text-muted-foreground/80">{description}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

/** Footer of a section card with its Save button (each section saves on its own). */
export function ReportSectionFooter({ label, note }: { label: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/40 bg-muted/20 px-5 py-3 md:px-6">
      {note && <span className="mr-auto text-[13px] text-muted-foreground">{note}</span>}
      <Button type="submit" className="h-11 gap-2 px-5 xl:h-9">
        <Save className="h-4 w-4" />
        {label}
      </Button>
    </div>
  );
}

/**
 * Sticky row of section links. Highlights the section currently in view.
 * Works on desktop and tablet; wraps onto a second line when it doesn't fit.
 */
export function ReportSectionNav({ sections }: { sections: { id: string; label: string }[] }) {
  const [active, setActive] = React.useState(sections[0]?.id);

  // Active = the last section whose top has scrolled past the sticky bar.
  // (Works for long sections too, and for any scrolling container.)
  React.useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = sections[0]?.id;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= 160) current = s.id;
      }
      // At the very bottom the last sections can't reach the top: pick the last one.
      const se = document.scrollingElement;
      if (se && se.scrollTop > 0 && se.scrollTop + se.clientHeight >= se.scrollHeight - 4)
        current = sections[sections.length - 1]?.id;
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  return (
    <nav
      aria-label="Page sections"
      className="sticky top-0 z-20 -mx-1 flex flex-wrap gap-2 bg-background/95 px-1 py-3 backdrop-blur supports-[backdrop-filter]:bg-white/80"
    >
      {sections.map((s, i) => {
        const isActive = active === s.id;
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-current={isActive ? "true" : undefined}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
              setActive(s.id);
            }}
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition-colors xl:h-9",
              isActive
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border/70 bg-card text-foreground hover:border-primary/40",
            )}
          >
            <span
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold",
                isActive ? "bg-white/20" : "bg-primary/10 text-primary",
              )}
            >
              {i + 1}
            </span>
            {s.label}
          </a>
        );
      })}
    </nav>
  );
}
