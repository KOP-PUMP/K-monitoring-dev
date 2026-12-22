import { useEffect, useMemo, useState } from "react";
import {
  Brush,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  PLANE_META,
  PLANE_ORDER,
  getAxisMapping,
  type Plane,
  type RawAxis,
  type VibrationSensorConfig,
} from "./sensorConfig";

/** One MARS record row: measured time + overall value. */
export type MeasureRecord = { time: string; value: string | number };
type AxisPick = { x: string; y: string; z: string };

const RAW_INDEX: Record<RawAxis, number> = { x: 0, y: 1, z: 2 };
const BRUSH_FROM = 30; // show a range slider once a day has this many records

interface RecordAxisPickerProps {
  config: VibrationSensorConfig;
  /** [x[], y[], z[]] as returned by /mars/measurements */
  measureData: MeasureRecord[][];
  pickVibeDate: AxisPick;
  onPickVibeDateChange: (axis: RawAxis, value: string) => void;
}

/**
 * Pick the MARS record for each plane, one plane at a time, by clicking a point
 * on that plane's value-over-time chart.
 */
export function RecordAxisPicker({
  config,
  measureData,
  pickVibeDate,
  onPickVibeDateChange,
}: RecordAxisPickerProps) {
  const mapping = getAxisMapping(config);
  const firstOpen = PLANE_ORDER.find((p) => !pickVibeDate[mapping[p]]) ?? "horizontal";
  const [plane, setPlane] = useState<Plane>(firstOpen);

  // New record list (another date) → start again from the first plane without a pick.
  useEffect(() => {
    setPlane(firstOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measureData]);

  const rowsOf = (p: Plane): MeasureRecord[] => {
    const list = measureData[RAW_INDEX[mapping[p]]];
    return Array.isArray(list) ? list : [];
  };

  const raw = mapping[plane];
  const rows = rowsOf(plane);
  const selected = pickVibeDate[raw];
  const selectedRow = rows.find((r) => r.time === selected);

  const pick = (time: string) => {
    onPickVibeDateChange(raw, time);
    // move on to the next plane that still has nothing picked
    const next = PLANE_ORDER.find((p) => p !== plane && !pickVibeDate[mapping[p]]);
    if (next) setPlane(next);
  };

  // Planes still waiting for a pick whose list has a record at exactly this time.
  const sameTimeTargets = selected
    ? PLANE_ORDER.filter(
        (p) =>
          p !== plane &&
          pickVibeDate[mapping[p]] !== selected &&
          rowsOf(p).some((r) => r.time === selected),
      )
    : [];

  return (
    <div className="flex flex-col gap-3">
      {/* plane tabs */}
      <div role="tablist" className="grid grid-cols-3 gap-2">
        {PLANE_ORDER.map((p) => {
          const r = mapping[p];
          const on = p === plane;
          const picked = pickVibeDate[r];
          return (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setPlane(p)}
              className={`flex flex-col items-start gap-0.5 rounded-[10px] px-3 py-2 text-left transition-colors ${
                on ? "border-2" : "border hover:bg-slate-50"
              }`}
              style={on ? { borderColor: PLANE_META[p].color, background: "#f8fafc" } : undefined}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="font-semibold" style={{ color: PLANE_META[p].text }}>
                  {PLANE_META[p].label}
                </span>
                {picked && (
                  <span
                    className="flex h-5 w-5 items-center justify-center rounded-full text-white"
                    style={{ background: PLANE_META[p].color }}
                    aria-label="selected"
                  >
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground">
                raw {r.toUpperCase()} · {rowsOf(p).length} records
              </span>
              <span className="text-xs tabular-nums truncate max-w-full">
                {picked ? picked : <span className="text-muted-foreground">ยังไม่เลือก</span>}
              </span>
            </button>
          );
        })}
      </div>

      {/* chart of the open plane */}
      <div className="rounded-[10px] border px-2 pt-3 pb-2">
        {rows.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            ไม่มี Record ของแกนนี้ในช่วงวันที่เลือก
          </div>
        ) : (
          <RecordChart
            rows={rows}
            color={PLANE_META[plane].color}
            selectedTime={selected}
            onPick={pick}
          />
        )}
      </div>

      {/* selection line */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        {selectedRow ? (
          <span>
            <span className="font-semibold" style={{ color: PLANE_META[plane].text }}>
              {PLANE_META[plane].label}
            </span>{" "}
            เลือก <span className="tabular-nums font-medium">{selectedRow.time}</span> ·{" "}
            <span className="tabular-nums">{Number(selectedRow.value).toFixed(3)} m/s²</span>
          </span>
        ) : (
          <span className="text-muted-foreground">กดจุดบนกราฟเพื่อเลือก Record ของแกนนี้</span>
        )}
        {sameTimeTargets.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              sameTimeTargets.forEach((p) => onPickVibeDateChange(mapping[p], selected))
            }
          >
            ใช้เวลานี้กับ {sameTimeTargets.map((p) => PLANE_META[p].label).join(" / ")}
          </Button>
        )}
      </div>
    </div>
  );
}

type ChartPoint = { time: string; value: number };
type ChartClickState = { activeLabel?: string | number } | null | undefined;
type DotProps = { cx?: number; cy?: number; payload?: ChartPoint; index?: number };

function RecordChart({
  rows,
  color,
  selectedTime,
  onPick,
}: {
  rows: MeasureRecord[];
  color: string;
  selectedTime: string;
  onPick: (time: string) => void;
}) {
  const data = useMemo<ChartPoint[]>(
    () =>
      rows
        .map((r) => ({ time: r.time, value: Number(r.value) }))
        .filter((r) => Number.isFinite(r.value))
        .sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0)),
    [rows],
  );

  // "2026/11/11 10:32:05" → show only the clock when every record is on the same day.
  const sameDay = new Set(data.map((d) => d.time.split(" ")[0])).size <= 1;
  const tick = (t: string) => {
    const [day, clock = ""] = String(t).split(" ");
    return sameDay ? clock : `${day.slice(5)} ${clock.slice(0, 5)}`;
  };

  const renderDot = (props: DotProps) => {
    const { cx, cy, payload, index } = props;
    if (cx == null || cy == null || !payload) return <g key={`d-${index}`} />;
    const on = payload.time === selectedTime;
    return (
      <circle
        key={`d-${index}`}
        cx={cx}
        cy={cy}
        r={on ? 7 : 4}
        fill={on ? color : "#fff"}
        stroke={on ? "#fff" : color}
        strokeWidth={on ? 3 : 2}
        style={{ cursor: "pointer" }}
        onClick={() => onPick(payload.time)}
      />
    );
  };

  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 8, right: 16, bottom: 4, left: 0 }}
          onClick={(state: ChartClickState) => {
            if (state?.activeLabel != null) onPick(String(state.activeLabel));
          }}
          style={{ cursor: "pointer" }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="time" tickFormatter={tick} minTickGap={24} tick={{ fontSize: 11 }} />
          <YAxis
            width={52}
            tick={{ fontSize: 11 }}
            label={{ value: "m/s²", angle: -90, position: "insideLeft", fontSize: 11 }}
          />
          <Tooltip
            formatter={(v: number) => [`${v.toFixed(4)} m/s²`, "Value"]}
            labelFormatter={(l) => `${l} · กดเพื่อเลือก`}
          />
          {selectedTime && (
            <ReferenceLine x={selectedTime} stroke={color} strokeDasharray="4 3" />
          )}
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={renderDot}
            activeDot={{ r: 6, style: { cursor: "pointer" } }}
            isAnimationActive={false}
          />
          {data.length >= BRUSH_FROM && (
            <Brush dataKey="time" height={22} tickFormatter={tick} travellerWidth={8} />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
