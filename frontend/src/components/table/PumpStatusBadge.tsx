import { cn } from "@/lib/utils";

type Tone = { label: string; className: string; dot: string };

/** Short label + colour for each pump_status value. The full text shows on hover. */
export function pumpStatusTone(status?: string | null): Tone {
  const s = (status ?? "").toLowerCase();
  if (s.includes("good"))
    return { label: "Good", className: "bg-green-100 text-green-800", dot: "bg-green-600" };
  if (s.includes("long term"))
    return { label: "Acceptable", className: "bg-blue-100 text-blue-800", dot: "bg-blue-600" };
  if (s.includes("short term"))
    return { label: "Short term only", className: "bg-amber-100 text-amber-800", dot: "bg-amber-600" };
  if (s.includes("damage"))
    return { label: "Damaging vibration", className: "bg-red-100 text-red-800", dot: "bg-red-600" };
  if (s.includes("new"))
    return { label: "New", className: "bg-slate-100 text-slate-700", dot: "bg-slate-500" };
  return {
    label: status || "—",
    className: "bg-slate-100 text-slate-700",
    dot: "bg-slate-400",
  };
}

export function PumpStatusBadge({ status }: { status?: string | null }) {
  const tone = pumpStatusTone(status);
  return (
    <span
      title={status ?? undefined}
      className={cn(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold",
        tone.className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", tone.dot)} />
      {tone.label}
    </span>
  );
}
