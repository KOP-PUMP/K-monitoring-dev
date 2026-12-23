import React, { useEffect, useId, useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { PumpEndView, DIAGRAM_POINTS } from "./PumpTrainDiagram";
import { SensorFront, SensorSide } from "./SensorGraphic";
import { RecordAxisPicker, type MeasureRecord } from "./RecordAxisPicker";
import {
  DEFAULT_VIBRATION_SENSOR_CONFIG,
  PLANE_META,
  PLANE_ORDER,
  POSITION_LABELS,
  SENSOR_ANGLES,
  formatSensorConfig,
  getAxisMapping,
  isAxisSwapped,
  isDefaultSensorConfig,
  planeOfRawAxis,
  type Position,
  type RawAxis,
  type VibrationSensorConfig,
} from "./sensorConfig";

type AxisPick = { x: string; y: string; z: string };

interface VibrationPointDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  position: Position;
  config: VibrationSensorConfig;
  /** Called when the user leaves step 1 with a placement. */
  onConfigChange: (config: VibrationSensorConfig) => void;
  /** "YYYY-MM-DD 00:00:00" or "" */
  pickDate: string;
  onPickDate: (date: Date) => void;
  /** Asks the parent to (re)load the record list for the current date. */
  onRequestMeasure: () => void;
  /** MARS record lists: [x[], y[], z[]] of { time, value } */
  measureData: MeasureRecord[][] | undefined;
  isFetchingMeasure: boolean;
  /** Why the record list could not be loaded, if it failed. */
  measureError?: string | null;
  /** False until the sensor node ids have come back from MARS. */
  equipmentReady: boolean;
  pickVibeDate: AxisPick;
  onPickVibeDateChange: (axis: RawAxis, value: string) => void;
  isSubmitting: boolean;
  /** Why "Get data" failed, if it did (the dialog stays open). */
  analysisError?: string | null;
  onGetData: () => void;
}

const ANGLE_NOTES: Record<number, string> = {
  0: "ด้านขวา",
  90: "บน · ปกติ",
  180: "ด้านซ้าย",
  270: "ด้านล่าง",
};
const POS_TEXT: Record<number, string> = {
  0: "ด้านขวา",
  90: "ด้านบน",
  180: "ด้านซ้าย",
  270: "ด้านล่าง",
};

export function VibrationPointDialog({
  open,
  onOpenChange,
  position,
  config,
  onConfigChange,
  pickDate,
  onPickDate,
  onRequestMeasure,
  measureData,
  isFetchingMeasure,
  measureError,
  equipmentReady,
  pickVibeDate,
  onPickVibeDateChange,
  isSubmitting,
  analysisError,
  onGetData,
}: VibrationPointDialogProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [draft, setDraft] = useState<VibrationSensorConfig>(config);

  // Every time the dialog opens (or switches point) start from step 1 with the saved placement.
  useEffect(() => {
    if (open) {
      setStep(1);
      setDraft(config);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, position]);

  const point = DIAGRAM_POINTS.find((p) => p.position === position);
  const goToStep2 = () => {
    onConfigChange(draft);
    setStep(2);
    if (pickDate && equipmentReady && !measureData && !isFetchingMeasure) onRequestMeasure();
  };
  const allPicked = !!(pickVibeDate.x && pickVibeDate.y && pickVibeDate.z);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[980px] w-[calc(100%-2rem)] p-0 gap-0 max-h-[92vh] overflow-y-auto">
        <DialogHeader className="px-6 pt-5 pb-3 text-left">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-full bg-[#1d5fd6] text-white font-bold flex items-center justify-center">
              {point?.badge}
            </span>
            <div className="flex flex-col">
              <DialogTitle>{POSITION_LABELS[position]}</DialogTitle>
              <DialogDescription>ตั้งค่าการวาง Sensor ก่อนดึงข้อมูล Vibration</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* stepper */}
        <div className="flex gap-2 px-6 pb-4 border-b">
          <StepBar active label="1 · การวาง Sensor" />
          <StepBar active={step === 2} label="2 · เลือก Record" />
        </div>

        {step === 1 ? (
          <PlacementStep draft={draft} setDraft={setDraft} />
        ) : (
          <RecordStep
            config={config}
            pickDate={pickDate}
            onPickDate={onPickDate}
            onRetry={onRequestMeasure}
            measureData={measureData}
            isFetchingMeasure={isFetchingMeasure}
            measureError={measureError}
            equipmentReady={equipmentReady}
            pickVibeDate={pickVibeDate}
            onPickVibeDateChange={onPickVibeDateChange}
            analysisError={analysisError}
          />
        )}

        {/* footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-t bg-muted/30">
          {step === 1 ? (
            <Button type="button" variant="link" className="px-0" onClick={() => setDraft({ ...DEFAULT_VIBRATION_SENSOR_CONFIG })}>
              คืนค่าเริ่มต้น (Y, 90°)
            </Button>
          ) : (
            <Button type="button" variant="link" className="px-0" onClick={() => setStep(1)}>
              ← กลับไปแก้การวาง Sensor
            </Button>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            {step === 1 ? (
              <Button type="button" onClick={goToStep2}>
                ถัดไป: เลือก Record
              </Button>
            ) : (
              <Button type="button" onClick={onGetData} disabled={!allPicked || isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Spinner className="mr-2 h-4 w-4" />
                    Loading...
                  </>
                ) : (
                  "Get data"
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StepBar({ active, label }: { active: boolean; label: string }) {
  return (
    <div className="flex-1 flex flex-col gap-1.5">
      <div className={`h-1 rounded-full ${active ? "bg-[#1d5fd6]" : "bg-border"}`} />
      <span className={`text-xs font-semibold ${active ? "text-[#1d5fd6]" : "text-muted-foreground"}`}>
        {label}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Step 1 — placement                                                  */
/* ------------------------------------------------------------------ */

function PlacementStep({
  draft,
  setDraft,
}: {
  draft: VibrationSensorConfig;
  setDraft: (c: VibrationSensorConfig) => void;
}) {
  const mapping = getAxisMapping(draft);
  const swapped = isAxisSwapped(draft);
  const isDefault = isDefaultSensorConfig(draft);

  return (
    <div className="flex flex-wrap gap-6 px-6 py-5">
      {/* end view */}
      <div className="flex-[3_1_420px] min-w-0 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="font-semibold">มุมการวาง (θ)</span>
          <span className="text-xs text-muted-foreground">
            End view (มองจากปลายเพลา) · Sensor อยู่{POS_TEXT[draft.angle]}
          </span>
        </div>
        <EndViewPlacement config={draft} />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>⊙ / ⊗ สีเขียว = แกน Axial (ตามแนวเพลา)</span>
          <span>Z = แกนสตัด ชี้ออกจากเพลาเสมอ</span>
          <span>สีแกน = Plane หลังสลับ (H ฟ้า · A เขียว · V ส้ม)</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {SENSOR_ANGLES.map((a) => {
            const on = draft.angle === a;
            return (
              <button
                key={a}
                type="button"
                aria-pressed={on}
                onClick={() => setDraft({ ...draft, angle: a })}
                className={`h-11 rounded-lg border text-[13px] font-semibold flex flex-col items-center justify-center leading-tight transition-colors ${
                  on ? "bg-[#1d5fd6] border-[#1d5fd6] text-white" : "bg-white border-[#d5d9e0] hover:bg-slate-50"
                }`}
              >
                <span>θ {a}°</span>
                <span className="text-[10px] font-medium opacity-85">{ANGLE_NOTES[a]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* axial + mapping */}
      <div className="flex-[2_1_300px] min-w-0 flex flex-col gap-5">
        <div className="flex flex-col gap-2.5">
          <div className="font-semibold">การหมุน Sensor (แกนที่ขนานเพลา)</div>
          <div className="text-xs text-muted-foreground -mt-1.5">
            มองจากด้านข้างของปั๊ม — แกนไหนของ Sensor ชี้ตามแนวเพลา
          </div>
          {(["y", "x"] as const).map((k) => {
            const on = draft.axialAxis === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setDraft({ ...draft, axialAxis: k })}
                className={`flex items-center gap-3 p-3 rounded-[10px] text-left transition-colors ${
                  on ? "border-2 border-[#1d5fd6] bg-[#eef4ff]" : "border border-[#d5d9e0] bg-white hover:bg-slate-50"
                }`}
              >
                <AxialOptionPicture axial={k} />
                <span className="flex flex-col">
                  <span className="font-semibold">Axial = {k.toUpperCase()}</span>
                  <span className="text-xs text-muted-foreground">
                    {k === "y" ? "ค่าปกติ — แกน Y ขนานเพลา" : "หันขวาง — แกน X ขนานเพลา"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">ผลการสลับแกน</span>
            <span
              className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                isDefault
                  ? "bg-[#e7f6ec] text-[#166534]"
                  : swapped
                    ? "bg-[#fff4e5] text-[#8a4b08]"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {isDefault ? "ค่าเริ่มต้น" : swapped ? "สลับแกน" : "ไม่สลับแกน"}
            </span>
          </div>
          <div className="flex flex-col rounded-[10px] border">
            {PLANE_ORDER.map((plane) => {
              const raw = mapping[plane];
              const moved = raw !== ({ horizontal: "x", axial: "y", vertical: "z" } as const)[plane];
              return (
                <div key={plane} className="flex items-center justify-between gap-2 px-3.5 py-3 border-b last:border-b-0">
                  <span className="flex flex-col">
                    <span className="font-semibold" style={{ color: PLANE_META[plane].text }}>
                      {PLANE_META[plane].label}
                    </span>
                    <span className="text-xs text-muted-foreground">{PLANE_META[plane].th}</span>
                  </span>
                  <span
                    className={`font-mono font-medium px-2 py-0.5 rounded-md ${
                      moved ? "bg-[#fff4e5] text-[#8a4b08]" : "bg-muted"
                    }`}
                  >
                    ← raw {raw.toUpperCase()}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="text-xs text-muted-foreground">
            ข้อมูลที่ดึงมาจะแสดงตามแกนด้านซ้ายนี้ทั้งกราฟและตาราง
          </div>
        </div>
      </div>
    </div>
  );
}

/** Pump end view with the real sensor drawn at angle θ around the shaft. */
function EndViewPlacement({ config }: { config: VibrationSensorConfig }) {
  const uid = useId().replace(/:/g, "");
  const gBody = `epBody${uid}`;
  const gSteel = `epSteel${uid}`;
  const th = config.angle;
  const rad = Math.PI / 180;
  const bx = 955 + 50 * Math.cos(th * rad);
  const by = 230 - 50 * Math.sin(th * rad);
  const a = (90 - th) * rad;
  const toGlobal = (x: number, y: number) => [
    bx + x * Math.cos(a) - y * Math.sin(a),
    by + x * Math.sin(a) + y * Math.cos(a),
  ];
  const radialLetter: RawAxis = config.axialAxis === "y" ? "x" : "y";
  const zPlane = planeOfRawAxis(config, "z");
  const tPlane = planeOfRawAxis(config, radialLetter);
  const [zLx, zLy] = toGlobal(0, -94);
  const [tLx, tLy] = toGlobal(56, -28);
  const [aLx, aLy] = toGlobal(config.axialAxis === "y" ? -18 : -24, -28);
  const showFront = config.axialAxis === "x";

  return (
    <svg
      viewBox="805 64 300 320"
      className="block w-full max-w-[400px] h-auto self-center rounded-[10px] bg-[#f7f9fb] border"
      role="img"
      aria-label={`End view of the pump with the sensor at ${th} degrees`}
    >
      <defs>
        <linearGradient id={gBody} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f07a62" />
          <stop offset="0.3" stopColor="#c8321f" />
          <stop offset="1" stopColor="#7d1a0e" />
        </linearGradient>
        <linearGradient id={gSteel} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef1f5" />
          <stop offset="0.45" stopColor="#c3cad3" />
          <stop offset="1" stopColor="#8f98a5" />
        </linearGradient>
      </defs>
      <g opacity={0.95}>
        <PumpEndView body={`url(#${gBody})`} steel={`url(#${gSteel})`} />
      </g>
      <g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${90 - th})`}>
        {showFront ? <SensorFront /> : <SensorSide />}
        {/* Z: radial, away from the shaft */}
        <line x1={0} y1={-54} x2={0} y2={-74} stroke={PLANE_META[zPlane].color} strokeWidth={2.6} />
        <polygon points="0,-83 -5.5,-72 5.5,-72" fill={PLANE_META[zPlane].color} />
        {/* tangential radial axis */}
        <line x1={showFront ? 18 : 10} y1={-28} x2={38} y2={-28} stroke={PLANE_META[tPlane].color} strokeWidth={2.6} />
        <polygon points="47,-28 36,-33.5 36,-22.5" fill={PLANE_META[tPlane].color} />
        {/* axial: along the shaft (out of / into the page) */}
        <circle cx={0} cy={-28} r={5.5} fill="#fff" stroke="#15803d" strokeWidth={2} />
        {showFront ? (
          <circle cx={0} cy={-28} r={1.9} fill="#15803d" />
        ) : (
          <path d="M -2.6 -30.6 L 2.6 -25.4 M 2.6 -30.6 L -2.6 -25.4" stroke="#15803d" strokeWidth={1.6} />
        )}
      </g>
      <g fontSize={14} fontWeight={700} fontFamily="ui-monospace, monospace" textAnchor="middle" dominantBaseline="middle">
        <text x={zLx} y={zLy} fill={PLANE_META[zPlane].text}>Z</text>
        <text x={tLx} y={tLy} fill={PLANE_META[tPlane].text}>{radialLetter.toUpperCase()}</text>
        <text x={aLx} y={aLy} fill={PLANE_META.axial.text}>{config.axialAxis.toUpperCase()}</text>
      </g>
    </svg>
  );
}

/** Sensor on the shaft seen from the side of the pump, for the Axial = Y / X cards. */
function AxialOptionPicture({ axial }: { axial: "x" | "y" }) {
  return (
    <svg width={104} height={80} viewBox="-52 -66 104 80" aria-hidden="true" className="flex-none">
      <rect x={-52} y={0} width={104} height={7} fill="#2f80c9" stroke="#123f6b" strokeWidth={1} />
      <line x1={-52} y1={3.5} x2={52} y2={3.5} stroke="#c43c2b" strokeWidth={0.8} strokeDasharray="8 2 2 2" />
      {axial === "y" ? <SensorFront /> : <SensorSide />}
      <line x1={19} y1={-28} x2={38} y2={-28} stroke="#15803d" strokeWidth={2.4} />
      <polygon points="47,-28 36,-33 36,-23" fill="#15803d" />
      <text x={34} y={-38} textAnchor="middle" fontSize={12} fontWeight={700} fill="#166534" fontFamily="ui-monospace, monospace">
        {axial.toUpperCase()}
      </text>
      <line x1={0} y1={-53} x2={0} y2={-60} stroke="#4a5160" strokeWidth={1.8} />
      <polygon points="0,-66 -4,-58 4,-58" fill="#4a5160" />
      <text x={9} y={-56} fontSize={11} fontWeight={700} fill="#4a5160" fontFamily="ui-monospace, monospace">
        Z
      </text>
      <text x={-48} y={-4} fontSize={8} fill="#4a5160">
        เพลา
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Step 2 — pick the MARS record for each raw axis                     */
/* ------------------------------------------------------------------ */

function StatusBox({
  tone,
  children,
}: {
  tone: "muted" | "error";
  children: React.ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex flex-col items-center justify-center gap-3 rounded-[10px] border px-4 py-10 text-center text-sm ${
        tone === "error"
          ? "border-[#f5c2c0] bg-[#fdf2f2] text-[#9b1c1c]"
          : "border-dashed text-muted-foreground"
      }`}
    >
      {children}
    </div>
  );
}

function RecordStep({
  config,
  pickDate,
  onPickDate,
  onRetry,
  measureData,
  isFetchingMeasure,
  measureError,
  equipmentReady,
  pickVibeDate,
  onPickVibeDateChange,
  analysisError,
}: {
  config: VibrationSensorConfig;
  pickDate: string;
  onPickDate: (date: Date) => void;
  onRetry: () => void;
  measureData: MeasureRecord[][] | undefined;
  isFetchingMeasure: boolean;
  measureError?: string | null;
  equipmentReady: boolean;
  pickVibeDate: AxisPick;
  onPickVibeDateChange: (axis: RawAxis, value: string) => void;
  analysisError?: string | null;
}) {
  // "YYYY-MM-DD …" or saved "YYYY/MM/DD …" → local date (Safari can't parse the
  // space-separated form). An unparsable value gives no date: an Invalid Date
  // crashes the calendar (RangeError in formatMonthYear).
  const selectedDate = pickDate
    ? (() => {
        const [y, m, d] = pickDate.slice(0, 10).split(/[-/]/).map(Number);
        const dt = new Date(y, m - 1, d);
        return Number.isNaN(dt.getTime()) ? undefined : dt;
      })()
    : undefined;
  const dateLabel = selectedDate?.toLocaleDateString("en-GB") ?? "";
  const totalRecords = (measureData ?? []).reduce(
    (n, list) => n + (Array.isArray(list) ? list.length : 0),
    0,
  );

  let content: React.ReactNode;
  if (!equipmentReady) {
    content = (
      <StatusBox tone="error">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        ยังไม่ได้รายการ Sensor (node id) จาก MARS — ตรวจการเชื่อมต่อ MARS แล้วโหลดหน้านี้ใหม่
      </StatusBox>
    );
  } else if (!pickDate) {
    content = (
      <StatusBox tone="muted">เลือกวันที่ในปฏิทิน เพื่อโหลดรายการ Record จาก Sensor</StatusBox>
    );
  } else if (isFetchingMeasure) {
    content = (
      <StatusBox tone="muted">
        <Spinner className="h-7 w-7" />
        กำลังโหลด Record ตั้งแต่วันที่ {dateLabel} จาก MARS…
      </StatusBox>
    );
  } else if (measureError) {
    content = (
      <StatusBox tone="error">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        <span>โหลด Record ไม่สำเร็จ: {measureError}</span>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
          ลองใหม่
        </Button>
      </StatusBox>
    );
  } else if (!measureData) {
    content = (
      <StatusBox tone="muted">
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
          โหลด Record ของวันที่เลือก
        </Button>
      </StatusBox>
    );
  } else if (totalRecords === 0) {
    content = (
      <StatusBox tone="muted">
        ไม่มี Record ตั้งแต่วันที่ {dateLabel} — ลองเลือกวันที่อื่น
      </StatusBox>
    );
  } else {
    content = (
      <RecordAxisPicker
        config={config}
        measureData={measureData}
        pickVibeDate={pickVibeDate}
        onPickVibeDateChange={onPickVibeDateChange}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 px-6 py-5">
      <div className="flex flex-col md:flex-row gap-5">
        {/* Inline calendar on purpose: ui/popover's z-index class (tw-z-50) is not generated
            by this Tailwind config, so a popover opened inside a dialog ends up behind it. */}
        <div className="flex flex-col gap-2 flex-none">
          <span className="text-[13px] font-semibold">วันที่วัด</span>
          <div className="rounded-[10px] border p-1 w-fit">
            <Calendar
              mode="single"
              selected={selectedDate}
              defaultMonth={selectedDate}
              captionLayout="dropdown"
              onSelect={(date: Date | undefined) => {
                if (date) onPickDate(date);
              }}
            />
          </div>
          <span className="inline-flex items-center self-start h-7 px-3 rounded-full bg-muted text-xs">
            {formatSensorConfig(config)}
          </span>
        </div>
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <span className="text-[13px] font-semibold">
            เลือก Record ทีละแกน — กดจุดบนกราฟ{dateLabel ? ` · ตั้งแต่ ${dateLabel}` : ""}
          </span>
          {content}
        </div>
      </div>
      {analysisError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[10px] border border-[#f5c2c0] bg-[#fdf2f2] px-3 py-2.5 text-sm text-[#9b1c1c]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
          <span>Get data ไม่สำเร็จ: {analysisError}</span>
        </div>
      )}
    </div>
  );
}
