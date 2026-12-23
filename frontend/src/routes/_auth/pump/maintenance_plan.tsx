import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarDays, ChevronDown, ClipboardCheck, Disc, FileDown, FileText, Package, Sparkles, Wrench } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/*
 * CONCEPT page — plant-level maintenance plan.
 * Shown to customers as a future feature: every number below is SAMPLE DATA, nothing is read from the API.
 * Matches the "Concept-MaintenancePlan" board in Claude Design.
 */

type Tone = "red" | "amber" | "blue" | "green";
const TONE: Record<Tone, string> = {
  red: "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
  amber: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
  blue: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200",
  green: "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200",
};
const PRIORITY: Record<string, Tone> = { "ทันที": "red", "รอบซ่อมถัดไป": "amber", "ติดตามผล": "blue" };
const RESULT: Record<string, Tone> = { "ต้องแก้ไข": "red", "เฝ้าระวัง": "amber", "ปกติ": "green" };

function Pill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-[22px] items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold", TONE[tone], className)}>
      {children}
    </span>
  );
}

type Row = {
  priority: keyof typeof PRIORITY;
  pump: string;
  tag: string;
  area: string;
  recommendation: string;
  reportDate: string;
  result: keyof typeof RESULT;
  due: string;
  status: { text: string; tone?: Tone };
};

const ROWS: Row[] = [
  { priority: "ทันที", pump: "KOP KISO 100x65-250", tag: "P-2201B", area: "Chemical Dosing · Caustic Unit", recommendation: "ตั้งระยะห่างใบพัด (Impeller clearance) ใหม่ — Shaft power เกิน Curve", reportDate: "14 ต.ค. 2026", result: "ต้องแก้ไข", due: "ภายใน 7 วัน", status: { text: "วางแผนแล้ว · 6 ม.ค.", tone: "blue" } },
  { priority: "ทันที", pump: "KOP KDIN 125x100-400", tag: "P-1104", area: "Cooling Water", recommendation: "ตรวจหาสาเหตุการสั่นสะเทือน Zone D (Alignment, ฐานยึด)", reportDate: "2 ธ.ค. 2026", result: "ต้องแก้ไข", due: "ภายใน 7 วัน", status: { text: "ยังไม่ทำ" } },
  { priority: "รอบซ่อมถัดไป", pump: "KOP KDIN 150-20", tag: "P-1101A", area: "Raw Water Pump House #1", recommendation: "เปลี่ยน Bearing 6309 C3 — ใช้งานครบ 3 ปี", reportDate: "20 พ.ย. 2026", result: "เฝ้าระวัง", due: "ก่อน 31 ม.ค.", status: { text: "ยังไม่ทำ" } },
  { priority: "รอบซ่อมถัดไป", pump: "KOP ETPL 050-050-130", tag: "P-3302", area: "Boiler Feed", recommendation: "เปลี่ยน Mechanical seal — Barrier fluid ลดลงเร็ว", reportDate: "28 พ.ย. 2026", result: "เฝ้าระวัง", due: "ก่อน 15 ก.พ.", status: { text: "ยังไม่ทำ" } },
  { priority: "ติดตามผล", pump: "KOP KMX-F-252", tag: "P-2105", area: "Process Water", recommendation: "ทดสอบซ้ำที่ Flow ในช่วงแนะนำ 80–110 % ของ BEP", reportDate: "5 ธ.ค. 2026", result: "ปกติ", due: "ภายใน 30 วัน", status: { text: "ยังไม่ทำ" } },
  { priority: "ติดตามผล", pump: "KOP KCR 32-160", tag: "P-4401", area: "Wastewater Lift", recommendation: "วัดการสั่นสะเทือนซ้ำหลังเปลี่ยน Coupling", reportDate: "10 ธ.ค. 2026", result: "ปกติ", due: "ภายใน 30 วัน", status: { text: "เสร็จแล้ว", tone: "green" } },
];

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const JOBS = [[2, 1, 4], [0, 1, 2], [0, 1, 3], [1, 2, 3], [0, 0, 2], [0, 3, 4], [0, 0, 3], [0, 1, 2], [0, 0, 4], [0, 2, 3], [0, 0, 2], [0, 1, 3]];
const TIMELINE = MONTHS.map((m, i) => ({ month: m, fix: JOBS[i][0], parts: JOBS[i][1], inspect: JOBS[i][2] }));
const SERIES = [
  { key: "fix", label: "แก้ไขตามรายงาน", color: "#dc2626" },
  { key: "parts", label: "เปลี่ยน Bearing / Seal ตามรอบ", color: "#f59e0b" },
  { key: "inspect", label: "ตรวจตามรอบ", color: "#93c5fd" },
] as const;

function Kpi({ icon: Icon, tone, label, value, sub }: { icon: React.ComponentType<{ className?: string }>; tone: Tone; label: string; value: number; sub: React.ReactNode }) {
  return (
    <Card className="flex gap-4 p-5">
      <span className={cn("flex h-10 w-10 flex-none items-center justify-center rounded-lg border-0", TONE[tone])}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <div className="text-sm text-muted-foreground">{label}</div>
        <div className="mt-0.5 flex items-baseline gap-1.5">
          <span className="text-3xl font-bold text-foreground">{value}</span>
          <span className="text-sm text-muted-foreground">ปั๊ม</span>
        </div>
        <div className="mt-1 text-[13px] text-foreground/80">{sub}</div>
      </div>
    </Card>
  );
}

function FakeSelect({ icon: Icon, children }: { icon: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <Button variant="outline" className="h-9 gap-2 font-normal" type="button">
      <Icon className="h-4 w-4 text-muted-foreground" />
      {children}
      <ChevronDown className="h-4 w-4 text-muted-foreground" />
    </Button>
  );
}

function MaintenancePlan() {
  return (
    <div className="flex-1 space-y-5 px-4 py-6 sm:px-8">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-amber-400 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
        <Sparkles className="h-4 w-4" />
        <b>Concept · แผนถัดไป</b>
        <span>ข้อมูลตัวอย่าง ยังไม่มีในระบบ — ร่วมกำหนดได้ว่าหน้านี้ควรมีอะไร</span>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Maintenance Plan</h2>
          <p className="mt-1 text-sm text-muted-foreground">Eastern Chemical Co., Ltd. · Map Ta Phut · 24 ปั๊ม</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <FakeSelect icon={Package}>ทุกพื้นที่</FakeSelect>
          <FakeSelect icon={CalendarDays}>ม.ค. – มี.ค. 2027</FakeSelect>
          <Button variant="outline" className="h-9 gap-2" type="button">
            <FileDown className="h-4 w-4" />
            Export แผนงาน
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Kpi icon={Wrench} tone="red" label="ต้องแก้ไขในไตรมาสนี้" value={4} sub={<span className="flex gap-1.5"><Pill tone="red">ทันที 2</Pill><Pill tone="amber">รอบซ่อมถัดไป 2</Pill></span>} />
        <Kpi icon={Disc} tone="amber" label="Bearing / Seal ใกล้รอบเปลี่ยน" value={3} sub="ภายใน 90 วัน · จากวันเปลี่ยนล่าสุดที่บันทึกไว้" />
        <Kpi icon={ClipboardCheck} tone="blue" label="ถึงรอบตรวจ" value={4} sub="ภายใน 30 วัน · ตามรอบตรวจที่กำหนดในรายงาน" />
      </div>

      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">สิ่งที่ต้องทำ</h3>
            <p className="text-sm text-muted-foreground">รวมข้อเสนอแนะจากรายงานล่าสุดของทุกปั๊ม เรียงตามความเร่งด่วน</p>
          </div>
          <div className="flex gap-2">
            <Pill tone="red">ทันที 2</Pill>
            <Pill tone="amber">รอบซ่อมถัดไป 2</Pill>
            <Pill tone="blue">ติดตามผล 2</Pill>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full min-w-[900px] border-collapse text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                {["ความเร่งด่วน", "ปั๊ม", "ข้อเสนอแนะจากรายงานล่าสุด", "รายงาน", "ควรทำ", "สถานะ"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2.5 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r) => (
                <tr key={r.tag} className="border-t align-top">
                  <td className="px-3 py-3"><Pill tone={PRIORITY[r.priority]}>{r.priority}</Pill></td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="font-semibold text-primary">{r.pump}</div>
                    <div className="text-xs text-muted-foreground">Tag {r.tag} · {r.area}</div>
                  </td>
                  <td className="px-3 py-3 text-foreground">{r.recommendation}</td>
                  <td className="whitespace-nowrap px-3 py-3">
                    <div className="flex items-center gap-1.5 text-[13px]"><FileText className="h-3.5 w-3.5 text-muted-foreground" />{r.reportDate}</div>
                    <Pill tone={RESULT[r.result]} className="mt-1 h-5 text-[11px]">{r.result}</Pill>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 font-semibold text-foreground">{r.due}</td>
                  <td className="px-3 py-3">
                    {r.status.tone ? <Pill tone={r.status.tone}>{r.status.text}</Pill> : <span className="text-[13px] text-muted-foreground">{r.status.text}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <div className="mb-2 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold">งานที่คาดว่าจะเกิด 12 เดือนข้างหน้า</h3>
            <p className="text-sm text-muted-foreground">จากรอบตรวจ วันเปลี่ยน Bearing / Seal ล่าสุด และข้อเสนอแนะที่ยังไม่ปิด · ใช้ดูว่าควรตั้งงบช่วงไหน</p>
          </div>
          <div className="flex flex-wrap gap-4 text-[13px]">
            {SERIES.map((s) => (
              <span key={s.key} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
                {s.label}
              </span>
            ))}
          </div>
        </div>
        <div className="h-[260px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={TIMELINE} margin={{ top: 20, right: 8, left: -20, bottom: 0 }}>
              <ReferenceArea x1="ม.ค." x2="มี.ค." fill="#3b82f6" fillOpacity={0.06} label={{ value: "ไตรมาสนี้", position: "insideTopLeft", fontSize: 11, fill: "#4d7cdb" }} />
              <CartesianGrid vertical={false} strokeOpacity={0.4} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} domain={[0, 8]} />
              <Tooltip cursor={{ fillOpacity: 0.05 }} />
              {SERIES.map((s, i) => (
                <Bar key={s.key} dataKey={s.key} name={s.label} stackId="jobs" fill={s.color} barSize={40} radius={i === SERIES.length - 1 ? [3, 3, 0, 0] : 0} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

export const Route = createFileRoute("/_auth/pump/maintenance_plan")({
  component: MaintenancePlan,
});
