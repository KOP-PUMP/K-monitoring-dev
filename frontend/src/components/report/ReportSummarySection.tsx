import { Check, Plus, X } from "lucide-react";
import { UseFormReturn } from "react-hook-form";
import { z } from "zod";

import { cn } from "@/lib/utils";
import { TextField } from "@/components/form/fields";
import { ReportSection } from "@/components/report/ReportSections";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EngineerReportCheckResultSchema } from "@/validators/engineer";

type ResultForm = UseFormReturn<z.infer<typeof EngineerReportCheckResultSchema>>;

/** Stored value of overall_assessment, and how it reads in the PDF. */
const ASSESSMENTS = [
  { value: "", label: "Not set", on: "border-border bg-background text-foreground" },
  { value: "ok", label: "ปกติ", on: "border-green-300 bg-green-50 text-green-800" },
  { value: "warn", label: "เฝ้าระวัง", on: "border-amber-300 bg-amber-50 text-amber-800" },
  { value: "bad", label: "ต้องแก้ไข", on: "border-red-300 bg-red-50 text-red-800" },
] as const;

/** Priorities are stored as the Thai label itself (printed as-is in the PDF). */
const RECOMMENDATION_PRIORITIES = ["ทันที", "รอบซ่อมบำรุงถัดไป", "ติดตามผล"] as const;

type Recommendation = { priority: string; text: string };

function parseRecommendations(raw: string | undefined | null): Recommendation[] {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    return Array.isArray(list)
      ? list
          .filter((r) => r && typeof r === "object")
          .map((r) => ({ priority: String(r.priority ?? ""), text: String(r.text ?? "") }))
      : [];
  } catch {
    return [];
  }
}

const textareaClass =
  "w-full min-w-0 resize-y rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed text-foreground shadow-none outline-none placeholder:text-muted-foreground/55 focus-visible:ring-2 focus-visible:ring-ring/40";

function Label({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="flex items-center gap-1 text-[13px] font-medium leading-[18px] text-foreground">
      {children}
      <span className="text-xs font-normal text-muted-foreground">(optional)</span>
    </label>
  );
}

/**
 * Report Edit section 6 — typed by the engineer for page 1 of the PDF.
 * Part of the Result form: saved with "Save summary" (same endpoint as Result).
 * Every field is optional; anything left empty is left out of the PDF.
 */
export function ReportSummarySection({ form, number = 6 }: { form: ResultForm; number?: number }) {
  const assessment = form.watch("overall_assessment") ?? "";
  const recommendations = parseRecommendations(form.watch("recommendations"));

  const setRecommendations = (list: Recommendation[]) =>
    form.setValue("recommendations", list.length ? JSON.stringify(list) : "", { shouldDirty: true });

  const updateRow = (i: number, patch: Partial<Recommendation>) =>
    setRecommendations(recommendations.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <ReportSection
      number={number}
      title="Report summary"
      description="Typed by the engineer. Every field is optional — anything left empty is left out of the PDF."
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5 md:col-span-2">
          <Label>Overall assessment</Label>
          <div role="radiogroup" aria-label="Overall assessment" className="flex flex-wrap gap-2">
            {ASSESSMENTS.map((a) => {
              const on = assessment === a.value;
              return (
                <button
                  key={a.value || "none"}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => form.setValue("overall_assessment", a.value, { shouldDirty: true })}
                  className={cn(
                    "inline-flex h-11 items-center gap-1.5 rounded-md border px-4 text-sm transition-colors xl:h-9",
                    on ? cn(a.on, "font-semibold") : "border-border bg-background font-medium text-foreground/80 hover:bg-muted/50",
                  )}
                >
                  {on && <Check className="h-3.5 w-3.5" />}
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 md:col-span-2">
          <Label htmlFor="summary_text">Summary</Label>
          <textarea
            id="summary_text"
            rows={3}
            placeholder="สรุปผลการตรวจสอบสั้น ๆ สำหรับลูกค้า"
            className={textareaClass}
            {...form.register("summary_text")}
          />
          <p className="text-xs text-muted-foreground">Shown next to the overall assessment on page 1 of the PDF.</p>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 md:col-span-2">
          <Label>Recommendations</Label>
          <div className="flex flex-col gap-2">
            {recommendations.map((r, i) => (
              <div key={i} className="grid grid-cols-[24px_minmax(0,1fr)_44px] items-start gap-2 md:grid-cols-[24px_200px_minmax(0,1fr)_44px] xl:grid-cols-[24px_200px_minmax(0,1fr)_36px]">
                <span className="flex h-11 items-center justify-center text-[13px] text-muted-foreground xl:h-9">{i + 1}</span>
                <Select value={r.priority || undefined} onValueChange={(v) => updateRow(i, { priority: v })}>
                  <SelectTrigger aria-label={`Priority of recommendation ${i + 1}`} className="h-11 xl:h-9">
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>
                  <SelectContent>
                    {RECOMMENDATION_PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <textarea
                  rows={1}
                  aria-label={`Recommendation ${i + 1}`}
                  placeholder="What should be done"
                  value={r.text}
                  onChange={(e) => updateRow(i, { text: e.target.value })}
                  className={cn(textareaClass, "col-start-2 min-h-11 md:col-start-auto xl:min-h-9")}
                />
                <button
                  type="button"
                  aria-label={`Remove recommendation ${i + 1}`}
                  onClick={() => setRecommendations(recommendations.filter((_, j) => j !== i))}
                  className="row-start-1 col-start-3 flex h-11 w-11 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-muted/50 md:col-start-auto md:row-start-auto xl:h-9 xl:w-9"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setRecommendations([...recommendations, { priority: "", text: "" }])}
              className="inline-flex h-11 items-center gap-1.5 self-start rounded-md border border-dashed border-border bg-background px-3 text-[13px] font-medium text-primary hover:bg-muted/40 xl:h-9"
            >
              <Plus className="h-4 w-4" />
              Add recommendation
            </button>
          </div>
          <p className="text-xs text-muted-foreground">Priority: ทันที · รอบซ่อมบำรุงถัดไป · ติดตามผล</p>
        </div>

        <TextField control={form.control} name="next_inspection" label="Next inspection" optional autoComplete="off" placeholder="e.g. ภายใน 3 เดือน" />
        <TextField
          control={form.control}
          name="inspector_position"
          label="Inspector position"
          optional
          autoComplete="off"
          help="Printed in the approval table."
        />
      </div>
    </ReportSection>
  );
}
