import React, { useEffect, useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Brush,
} from "recharts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { FormBox } from "@/components/common/FormBox";
import {
  useGetEquipmentFromMars,
  useGetAllMeasureDataFromMars,
  useGetAnalysisData,
} from "@/hook/engineer/engineer";
import { getAnalysisData as getAnalysisDataApi } from "@/api/engineer/engineer";
import {
  EngineerReportCheckVibe,
  EngineerVibrationAnalysisPositionData,
} from "@/types/amalytic/report_check_data";
import {
  DEFAULT_VIBRATION_SENSOR_CONFIG,
  POSITIONS,
  POSITION_LABELS,
  formatSensorConfig,
  getAxisMapping,
  isAxisSwapped,
  normalizeVibrationAxes,
  readSavedSensorConfig,
  savedPlaneTimesToRawTimes,
  type Position,
  type VibrationSensorConfig,
} from "@/components/vibration/sensorConfig";
import {
  DIAGRAM_POINTS,
  POINT_COLORS,
  PumpTrainDiagram,
} from "@/components/vibration/PumpTrainDiagram";
import { VibrationPointDialog } from "@/components/vibration/VibrationPointDialog";

// Kept exported here so existing imports of these from this file keep working.
export {
  DEFAULT_VIBRATION_SENSOR_CONFIG,
  normalizeVibrationAxes,
  type VibrationSensorConfig,
};

/** A saved measuring point: its position and the saved time of each plane. */
type VibePoint = { position: string; x?: string; y?: string; z?: string };
const VIBE_POINT_NAMES: Record<string, string> = {
  motor_nde: "A · Motor NDE",
  motor_de: "B · Motor DE",
  pump_de: "C · Pump DE",
  pump_nde: "D · Pump NDE",
};

type MeasureType = "acceleration" | "velocity" | "displacement";

const AXIS_COLORS = { x: "#2563eb", y: "#15803d", z: "#c2410c" };
const AXIS_LABELS = { x: "Horizontal", y: "Axial", z: "Vertical" };

const buildWaveData = (
  d: EngineerVibrationAnalysisPositionData,
  type: MeasureType,
) =>
  Array.from(
    {
      length: Math.max(
        d.x[type].data.length,
        d.y[type].data.length,
        d.z[type].data.length,
      ),
    },
    (_, i) => ({
      point: i,
      x: d.x[type].data[i] ?? null,
      y: d.y[type].data[i] ?? null,
      z: d.z[type].data[i] ?? null,
    }),
  );

const buildSpectrumData = (
  d: EngineerVibrationAnalysisPositionData,
  type: MeasureType,
) =>
  Array.from(
    {
      length: Math.max(
        d.x[type].spectrum.data.length,
        d.y[type].spectrum.data.length,
        d.z[type].spectrum.data.length,
      ),
    },
    (_, i) => ({
      point: +(i * d.x[type].spectrum.xinterval).toFixed(3),
      x: d.x[type].spectrum.data[i] ?? null,
      y: d.y[type].spectrum.data[i] ?? null,
      z: d.z[type].spectrum.data[i] ?? null,
    }),
  );

const VibrationChart = ({
  data,
  title,
  xLabel,
  selectedAxes,
}: {
  data: any[];
  title: string;
  xLabel: string;
  selectedAxes: ("x" | "y" | "z")[];
}) => (
  <div className="w-full h-64">
    <p className="text-sm text-gray-600 mb-1">{title}</p>
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis
          dataKey="point"
          label={{ value: xLabel, position: "insideBottomRight", offset: -5 }}
        />
        <YAxis />
        <Tooltip />
        <Legend />
        {(["x", "y", "z"] as const)
          .filter((a) => selectedAxes.includes(a))
          .map((a) => (
            <Line
              key={a}
              type="monotone"
              dot={false}
              dataKey={a}
              name={AXIS_LABELS[a]}
              stroke={AXIS_COLORS[a]}
              isAnimationActive={false}
            />
          ))}
        <Brush />
      </LineChart>
    </ResponsiveContainer>
  </div>
);

const VibrationGraphs = React.memo(
  ({
    data,
    selectedAxes,
    onToggleAxis,
  }: {
    data: EngineerVibrationAnalysisPositionData;
    selectedAxes: ("x" | "y" | "z")[];
    onToggleAxis: (axis: "x" | "y" | "z") => void;
  }) => {
    const measures: { type: MeasureType; label: string }[] = [
      { type: "acceleration", label: "Acceleration" },
      { type: "velocity", label: "Velocity" },
      { type: "displacement", label: "Displacement" },
    ];

    // Only recomputes when data changes, not on every parent render
    const chartData = useMemo(
      () =>
        measures.map(({ type, label }) => ({
          type,
          label,
          wave: buildWaveData(data, type),
          spectrum: buildSpectrumData(data, type),
        })),
      [data],
    );

    return (
      <div className="flex flex-col gap-6 pt-4">
        {/* Axis selector */}
        <div className="flex gap-4 items-center">
          <span className="text-sm font-medium">Show axis:</span>
          {(["x", "y", "z"] as const).map((a) => (
            <label
              key={a}
              className="flex items-center gap-1.5 cursor-pointer text-sm"
            >
              <Checkbox
                checked={selectedAxes.includes(a)}
                onCheckedChange={() => onToggleAxis(a)}
              />
              <span style={{ color: AXIS_COLORS[a] }}>{AXIS_LABELS[a]}</span>
            </label>
          ))}
        </div>

        {/* Charts */}
        {chartData.map(({ type, label, wave, spectrum }) => (
          <div key={type} className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-decoration-line: underline">
              {label}
            </p>
            <div className="flex flex-col md:flex-row gap-4">
              <div className="flex-1">
                <VibrationChart
                  data={wave}
                  title={`${label} Wave`}
                  xLabel={data.x.xunit}
                  selectedAxes={selectedAxes}
                />
              </div>
              <div className="flex-1">
                <VibrationChart
                  data={spectrum}
                  title={`${label} Spectrum`}
                  xLabel="Hz"
                  selectedAxes={selectedAxes}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  },
);

export interface VibrationCheckSectionProps {
  /** Fired whenever the computed Horizontal/Vertical/Axial data changes, so a
   * parent (e.g. the engineer report form) can read it when it submits. */
  onVibrationAnalysisDataChange?: (
    data: Record<Position, EngineerVibrationAnalysisPositionData | null>,
  ) => void;
  /** Previously saved check (from an existing report) to auto-load graphs/values for on mount. */
  savedVibeData?: Partial<EngineerReportCheckVibe> | null;
  /** Fired whenever a point's sensor placement changes, so the report can save it. */
  onSensorConfigChange?: (configs: Record<Position, VibrationSensorConfig>) => void;
}

export function VibrationCheckSection({
  onVibrationAnalysisDataChange,
  savedVibeData,
  onSensorConfigChange,
}: VibrationCheckSectionProps) {
  const getEquipmentFromMars = useGetEquipmentFromMars();
  const getAllMeasureDataFromMars = useGetAllMeasureDataFromMars();
  const getAnalysisData = useGetAnalysisData();

  const [MARSEquipmentData, setMARSEquipmentData] = useState<{
    x_id: string;
    y_id: string;
    z_id: string;
  }>({ x_id: "", y_id: "", z_id: "" });
  const [MARSMeasureData, setMARSMeasureData] = useState<Record<string, any>>(
    {},
  );
  const [fetchingMeasurePosition, setFetchingMeasurePosition] = useState<
    string | null
  >(null);
  const [selectedVibAxes, setSelectedVibAxes] = useState<
    Record<string, ("x" | "y" | "z")[]>
  >({
    pump_nde: ["x", "y", "z"],
    pump_de: ["x", "y", "z"],
    motor_nde: ["x", "y", "z"],
    motor_de: ["x", "y", "z"],
  });
  const [vibrationAnalysisData, setVibrationAnalysisData] = useState<
    Record<Position, EngineerVibrationAnalysisPositionData | null>
  >({
    pump_nde: null,
    pump_de: null,
    motor_nde: null,
    motor_de: null,
  });
  const [vibrationSensorConfig, setVibrationSensorConfig] = useState<
    Record<Position, VibrationSensorConfig>
  >({
    pump_nde: { ...DEFAULT_VIBRATION_SENSOR_CONFIG },
    pump_de: { ...DEFAULT_VIBRATION_SENSOR_CONFIG },
    motor_nde: { ...DEFAULT_VIBRATION_SENSOR_CONFIG },
    motor_de: { ...DEFAULT_VIBRATION_SENSOR_CONFIG },
  });
  const updateVibrationSensorConfig = (
    position: Position,
    patch: Partial<VibrationSensorConfig>,
  ) => {
    setVibrationSensorConfig((prev) => ({
      ...prev,
      [position]: { ...prev[position], ...patch },
    }));
  };
  const [pickDate, setPickDate] = useState<any>({
    pump_nde: "",
    pump_de: "",
    motor_nde: "",
    motor_de: "",
  });
  const [pickVibeDate, setPickVibeDate] = useState<
    Record<string, { x: string; y: string; z: string }>
  >({
    pump_nde: { x: "", y: "", z: "" },
    pump_de: { x: "", y: "", z: "" },
    motor_nde: { x: "", y: "", z: "" },
    motor_de: { x: "", y: "", z: "" },
  });
  const [dialogOpen, setDialogOpen] = useState<any>({
    pump_nde: false,
    pump_de: false,
    motor_nde: false,
    motor_de: false,
  });
  const [isAutoLoadingVibe, setIsAutoLoadingVibe] = useState(false);
  // Shown inside the point dialog so a failed request is never silent.
  const [measureError, setMeasureError] = useState<Record<string, string | null>>({});
  const [analysisError, setAnalysisError] = useState<Record<string, string | null>>({});
  const [activePosition, setActivePosition] = useState<Position | null>(null);

  // Placement saved with an existing report (old reports without it = default Y / 90°).
  useEffect(() => {
    if (!savedVibeData?.check_id) return;
    setVibrationSensorConfig({
      pump_nde: readSavedSensorConfig(savedVibeData, "pump_nde"),
      pump_de: readSavedSensorConfig(savedVibeData, "pump_de"),
      motor_nde: readSavedSensorConfig(savedVibeData, "motor_nde"),
      motor_de: readSavedSensorConfig(savedVibeData, "motor_de"),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedVibeData?.check_id]);

  // Let the report form know the placement so it is saved with the report.
  useEffect(() => {
    onSensorConfigChange?.(vibrationSensorConfig);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vibrationSensorConfig]);

  // Notify the parent (report form, if any) whenever the computed values change.
  useEffect(() => {
    onVibrationAnalysisDataChange?.(vibrationAnalysisData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vibrationAnalysisData]);

  const handleDatePickFormatChange = (date: Date, datePickerKey: string) => {
    const year_pick = date.getFullYear();
    const month_pick = String(date.getMonth() + 1).padStart(2, "0");
    const day_pick = String(date.getDate()).padStart(2, "0");
    const formattedDateTime = `${year_pick}-${month_pick}-${day_pick} 00:00:00`;

    setPickDate((prev: any) => ({
      ...prev,
      [datePickerKey]: formattedDateTime,
    }));
    return formattedDateTime;
  };

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const year_tomorrow = tomorrow.getFullYear();
  const month_tomorrow = String(tomorrow.getMonth() + 1).padStart(2, "0");
  const day_tomorrow = String(tomorrow.getDate()).padStart(2, "0");
  const formattedTomorrowDateTime = `${year_tomorrow}-${month_tomorrow}-${day_tomorrow} 00:00:00`;

  const handleSelectCordinate = (
    id: { x_id: string; y_id: string; z_id: string },
    position: string,
    startTime: string = pickDate[position],
  ) => {
    const data_out = [
      {
        node_code: "",
        node_id: id.x_id,
        data_index: 20,
        start_time: startTime,
        end_time: formattedTomorrowDateTime,
        page_index: 1,
        page_size: 1000,
      },
      {
        node_code: "",
        node_id: id.y_id,
        data_index: 20,
        start_time: startTime,
        end_time: formattedTomorrowDateTime,
        page_index: 1,
        page_size: 1000,
      },
      {
        node_code: "",
        node_id: id.z_id,
        data_index: 20,
        start_time: startTime,
        end_time: formattedTomorrowDateTime,
        page_index: 1,
        page_size: 1000,
      },
    ];
    setFetchingMeasurePosition(position);
    setMeasureError((prev) => ({ ...prev, [position]: null }));
    setMARSMeasureData((prev) => ({ ...prev, [position]: undefined }));
    getAllMeasureDataFromMars.mutate(data_out, {
      onSuccess: (data) => {
        // Expected [x[], y[], z[]]; anything else is reported instead of showing an empty list.
        if (!Array.isArray(data) || data.length < 3) {
          setMeasureError((prev) => ({
            ...prev,
            [position]: "MARS ส่งข้อมูลกลับมาในรูปแบบที่ไม่รู้จัก",
          }));
          return;
        }
        setMARSMeasureData((prev) => ({ ...prev, [position]: data }));
      },
      onError: (err) => {
        setMeasureError((prev) => ({ ...prev, [position]: requestErrorMessage(err) }));
      },
      onSettled: () => {
        setFetchingMeasurePosition((current) =>
          current === position ? null : current,
        );
      },
    });
  };

  const handleGetVibrationData = (
    equipment: { x_id: string; y_id: string; z_id: string },
    vibration_point: { x: string; y: string; z: string },
    position: string,
  ) => {
    const data_out = [];
    data_out.push({
      node_code: "",
      node_id: equipment.x_id,
      data_index: 20,
      time: vibration_point.x,
    });
    data_out.push({
      node_code: "",
      node_id: equipment.y_id,
      data_index: 20,
      time: vibration_point.y,
    });
    data_out.push({
      node_code: "",
      node_id: equipment.z_id,
      data_index: 20,
      time: vibration_point.z,
    });
    setAnalysisError((prev) => ({ ...prev, [position]: null }));
    getAnalysisData.mutate(data_out, {
      onSuccess: (data) => {
        const normalized = normalizeVibrationAxes(
          data,
          vibrationSensorConfig[position as Position] ??
            DEFAULT_VIBRATION_SENSOR_CONFIG,
        );
        setVibrationAnalysisData((prev) => ({
          ...prev,
          [position]: normalized,
        }));
        setDialogOpen((prev: any) => ({ ...prev, [position]: false }));
      },
      onError: (err) => {
        // Keep the dialog open so the user sees why and can pick other records.
        setAnalysisError((prev) => ({ ...prev, [position]: requestErrorMessage(err) }));
      },
    });
  };

  const handleToggleVibAxis = React.useCallback(
    (position: string, axis: "x" | "y" | "z") => {
      setSelectedVibAxes((prev) => ({
        ...prev,
        [position]: prev[position].includes(axis)
          ? prev[position].filter((a) => a !== axis)
          : [...prev[position], axis],
      }));
    },
    [],
  );

  /* Get node ID from MARS by track the network request in browser inspection mode*/
  useEffect(() => {
    getEquipmentFromMars.mutate(
      {
        node_code: "",
        node_id: "5c0d8c27-8c63-434d-a7a8-775c19f177e9",
        data_index: 20,
        start_time: "2025-1-1 00:00:00",
        end_time: formattedTomorrowDateTime,
      },
      {
        onSuccess: (data) => {
          setMARSEquipmentData(data);
        },
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-load graphs on mount when a saved check (an existing report) + equipment IDs are both ready
  // Graphs of the saved points. Each point loads on its own: its graph shows
  // as soon as it arrives, a slow MARS answer is retried once, and points that
  // still fail are listed with a Retry button (one slow point no longer drops
  // all four, as Promise.all did).
  const [failedVibe, setFailedVibe] = useState<VibePoint[]>([]);
  const loadVibePositions = (list: VibePoint[]) => {
    if (list.length === 0) return;
    setIsAutoLoadingVibe(true);
    setFailedVibe([]);
    const loadOne = ({ position, x, y, z }: VibePoint) => {
      // Saved times are per plane (already swapped); MARS needs them per raw sensor node.
      const config = readSavedSensorConfig(savedVibeData, position as Position);
      const raw = savedPlaneTimesToRawTimes(config, { x, y, z });
      const payload = [
        { node_code: "", node_id: MARSEquipmentData.x_id, data_index: 20, time: raw.x },
        { node_code: "", node_id: MARSEquipmentData.y_id, data_index: 20, time: raw.y },
        { node_code: "", node_id: MARSEquipmentData.z_id, data_index: 20, time: raw.z },
      ];
      return getAnalysisDataApi(payload).then((data) => normalizeVibrationAxes(data, config));
    };
    Promise.allSettled(
      list.map((point) =>
        loadOne(point)
          .catch(() => loadOne(point)) // one retry: MARS is often just slow
          .then((data) => {
            setVibrationAnalysisData((prev) => ({ ...prev, [point.position]: data }));
          })
          .catch((err) => {
            console.error(`Vibration graph for ${point.position} failed:`, err);
            setFailedVibe((prev) => [...prev, point]);
          }),
      ),
    ).finally(() => setIsAutoLoadingVibe(false));
  };

  const autoLoadedVibeRef = React.useRef(false);
  useEffect(() => {
    if (autoLoadedVibeRef.current) return;
    if (!MARSEquipmentData.x_id) return;
    if (!savedVibeData?.check_id) return;

    autoLoadedVibeRef.current = true;

    const vd = savedVibeData;
    const positions = [
      {
        position: "pump_nde",
        x: vd.pump_nde_x_date,
        y: vd.pump_nde_y_date,
        z: vd.pump_nde_z_date,
      },
      {
        position: "pump_de",
        x: vd.pump_de_x_date,
        y: vd.pump_de_y_date,
        z: vd.pump_de_z_date,
      },
      {
        position: "motor_nde",
        x: vd.motor_nde_x_date,
        y: vd.motor_nde_y_date,
        z: vd.motor_nde_z_date,
      },
      {
        position: "motor_de",
        x: vd.motor_de_x_date,
        y: vd.motor_de_y_date,
        z: vd.motor_de_z_date,
      },
    ];
    const selectDate = positions.map(({ position, x, y, z }) => ({
      position,
      // Saved dates come back as "YYYY/MM/DD HH:mm:ss"; the picker and the
      // record query use "YYYY-MM-DD HH:mm:ss".
      oldestDate: ([x, y, z].filter(Boolean).sort()[0] || "").replace(/\//g, "-"),
    }));

    const toFetch = positions.filter(({ x, y, z }) => x && y && z);

    if (toFetch.length === 0) return;

    setPickDate((prev: any) => ({
      ...prev,
      pump_nde: selectDate.find((d) => d.position === "pump_nde")?.oldestDate || "",
      pump_de: selectDate.find((d) => d.position === "pump_de")?.oldestDate || "",
      motor_nde: selectDate.find((d) => d.position === "motor_nde")?.oldestDate || "",
      motor_de: selectDate.find((d) => d.position === "motor_de")?.oldestDate || "",
    }));
    loadVibePositions(toFetch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [MARSEquipmentData.x_id, savedVibeData?.check_id]);

  const loaded = POSITIONS.reduce(
    (acc, p) => ({ ...acc, [p]: !!vibrationAnalysisData[p] }),
    {} as Record<Position, boolean>,
  );

  // Clicking a point on the drawing selects it and opens its placement dialog.
  const openPoint = (position: Position) => {
    setActivePosition(position);
    setDialogOpen((prev: any) => ({ ...prev, [position]: true }));
  };

  const activeData = activePosition ? vibrationAnalysisData[activePosition] : null;
  const activeConfig = activePosition
    ? vibrationSensorConfig[activePosition] ?? DEFAULT_VIBRATION_SENSOR_CONFIG
    : DEFAULT_VIBRATION_SENSOR_CONFIG;
  const activeMapping = getAxisMapping(activeConfig);

  return (
    <FormBox field="Vibration Check">
      <div className="flex flex-col gap-4">
        {isAutoLoadingVibe && (
          <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <Spinner className="h-4 w-4" />
            Loading vibration data...
          </div>
        )}
        {!isAutoLoadingVibe && failedVibe.length > 0 && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <span className="min-w-0 flex-1">
              Couldn’t load the graphs for{" "}
              <b>{failedVibe.map((p) => VIBE_POINT_NAMES[p.position] ?? p.position).join(", ")}</b>
              {" "}— the vibration server (MARS) didn’t answer in time. The saved values are not affected.
            </span>
            <Button type="button" variant="outline" size="sm" onClick={() => loadVibePositions(failedVibe)}>
              Retry
            </Button>
          </div>
        )}

        <PumpTrainDiagram
          activePosition={activePosition}
          loaded={loaded}
          configs={vibrationSensorConfig}
          onSelect={openPoint}
        />

        {/* point list: view a point's graphs, or set it up */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {DIAGRAM_POINTS.map((p) => {
            const isActive = activePosition === p.position;
            const isLoaded = loaded[p.position];
            const color = isLoaded
              ? POINT_COLORS.loaded
              : isActive
                ? POINT_COLORS.active
                : POINT_COLORS.empty;
            return (
              <div
                key={p.position}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 ${
                  isActive ? "border-2 border-[#1d5fd6] bg-[#f5f8ff]" : "border"
                }`}
              >
                <button
                  type="button"
                  className="flex flex-1 min-w-0 items-center gap-2 text-left"
                  onClick={() => setActivePosition(p.position)}
                >
                  <span
                    className="flex-none w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center"
                    style={{ background: color }}
                  >
                    {p.badge}
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="text-sm font-semibold truncate">
                      {POSITION_LABELS[p.position]}
                    </span>
                    <span className="text-xs text-muted-foreground truncate">
                      {isLoaded
                        ? formatSensorConfig(vibrationSensorConfig[p.position])
                        : "ยังไม่มีข้อมูล"}
                    </span>
                  </span>
                </button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openPoint(p.position)}
                >
                  {isLoaded ? "แก้ไข" : "ตั้งค่า"}
                </Button>
              </div>
            );
          })}
        </div>

        {/* graphs of the selected point */}
        {activePosition && activeData ? (
          <div className="flex flex-col gap-2 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                {POSITION_LABELS[activePosition]} · Vibration graphs
              </span>
              <span className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-muted px-2.5 py-1">
                  {formatSensorConfig(activeConfig)}
                </span>
                {isAxisSwapped(activeConfig) && (
                  <span className="rounded-full bg-[#fff4e5] px-2.5 py-1 font-medium text-[#8a4b08]">
                    สลับแกนแล้ว · H←{activeMapping.horizontal.toUpperCase()} A←
                    {activeMapping.axial.toUpperCase()} V←
                    {activeMapping.vertical.toUpperCase()}
                  </span>
                )}
              </span>
            </div>
            <VibrationGraphs
              data={activeData}
              selectedAxes={selectedVibAxes[activePosition]}
              onToggleAxis={(axis) => handleToggleVibAxis(activePosition, axis)}
            />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            {activePosition
              ? `ยังไม่มีข้อมูล Vibration สำหรับ ${POSITION_LABELS[activePosition]} — กด "ตั้งค่า" เพื่อเลือกการวาง Sensor และดึงข้อมูล`
              : "คลิกจุดวัดบนภาพ เลือกการวาง Sensor แล้วกด Get data — กราฟและตารางจะแสดงตาม Horizontal / Axial / Vertical ที่สลับแกนให้แล้ว"}
          </div>
        )}

        <div className="w-full flex md:flex-row flex-col gap-4 py-4">
          <VibrationSummaryTable
            title="Pump"
            columns={["PE (NDE)", "CE (DE)"]}
            data={vibrationAnalysisData}
            first="pump_nde"
            second="pump_de"
          />
          <VibrationSummaryTable
            title="Motor"
            columns={["NDE", "DE"]}
            data={vibrationAnalysisData}
            first="motor_nde"
            second="motor_de"
          />
        </div>
      </div>

      {activePosition && (
        <VibrationPointDialog
          open={!!dialogOpen[activePosition]}
          onOpenChange={(open) =>
            setDialogOpen((prev: any) => ({ ...prev, [activePosition]: open }))
          }
          position={activePosition}
          config={activeConfig}
          onConfigChange={(config) => updateVibrationSensorConfig(activePosition, config)}
          pickDate={pickDate[activePosition]}
          onPickDate={(date) => {
            const formatted = handleDatePickFormatChange(date, activePosition);
            setPickVibeDate((prev) => ({
              ...prev,
              [activePosition]: { x: "", y: "", z: "" },
            }));
            handleSelectCordinate(MARSEquipmentData, activePosition, formatted);
          }}
          onRequestMeasure={() =>
            handleSelectCordinate(MARSEquipmentData, activePosition)
          }
          measureData={MARSMeasureData[activePosition]}
          isFetchingMeasure={
            getAllMeasureDataFromMars.isPending &&
            fetchingMeasurePosition === activePosition
          }
          measureError={measureError[activePosition]}
          equipmentReady={!!MARSEquipmentData.x_id}
          analysisError={analysisError[activePosition]}
          pickVibeDate={pickVibeDate[activePosition]}
          onPickVibeDateChange={(axis, value) =>
            setPickVibeDate((prev) => ({
              ...prev,
              [activePosition]: { ...prev[activePosition], [axis]: value },
            }))
          }
          isSubmitting={getAnalysisData.isPending}
          onGetData={() =>
            handleGetVibrationData(
              MARSEquipmentData,
              pickVibeDate[activePosition],
              activePosition,
            )
          }
        />
      )}
    </FormBox>
  );
}

/** Readable message from an axios / fetch error (backend sends { error }). */
function requestErrorMessage(err: unknown): string {
  if (err && typeof err === "object") {
    const res = (err as { response?: { status?: number; data?: unknown } }).response;
    const data = res?.data;
    if (data && typeof data === "object" && "error" in data) {
      return String((data as { error: unknown }).error);
    }
    if (res?.status) return `HTTP ${res.status}`;
    if ("message" in err) return String((err as { message: unknown }).message);
  }
  return "ไม่ทราบสาเหตุ";
}

function VibrationSummaryTable({
  title,
  columns,
  data,
  first,
  second,
}: {
  title: string;
  columns: [string, string];
  data: Record<Position, EngineerVibrationAnalysisPositionData | null>;
  first: Position;
  second: Position;
}) {
  const metrics: {
    key: "acceleration" | "velocity" | "displacement";
    label: string;
  }[] = [
    { key: "acceleration", label: "Acceleration (m/s²)" },
    { key: "velocity", label: "Velocity (mm/s)" },
    { key: "displacement", label: "Displacement (µm)" },
  ];
  const planes: { key: "y" | "x" | "z"; label: string }[] = [
    { key: "y", label: "Axial" },
    { key: "x", label: "Horizontal" },
    { key: "z", label: "Vertical" },
  ];

  return (
    <Table className="border-r">
      <TableHeader>
        <TableRow className="border border-none hover:bg-transparent">
          <TableHead colSpan={1} className="w-8"></TableHead>
          <TableHead colSpan={1} className="w-[150px]"></TableHead>
          <TableHead colSpan={2} className="text-center border">
            {title}
          </TableHead>
        </TableRow>
        <TableRow className="hover:bg-transparent">
          <TableHead colSpan={1}></TableHead>
          <TableHead colSpan={1}></TableHead>
          <TableHead colSpan={1} className="text-center border-x">
            {columns[0]}
          </TableHead>
          <TableHead colSpan={1} className="text-center border-r">
            {columns[1]}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="border">
        {planes.map((plane) => (
          <React.Fragment key={plane.key}>
            <TableCell
              rowSpan={4}
              className="text-center align-middle border-r"
            >
              <div className="rotate-[-90deg] whitespace-nowrap">
                {plane.label}
              </div>
            </TableCell>
            {metrics.map((metric) => (
              <TableRow key={metric.key}>
                <TableCell className="text-start align-middle border-r">
                  {metric.label}
                </TableCell>
                <TableCell className="text-right align-middle border-r">
                  {data[first]?.[plane.key][metric.key].rms?.toFixed(4) ?? "-"}
                </TableCell>
                <TableCell className="text-right align-middle border-r">
                  {data[second]?.[plane.key][metric.key].rms?.toFixed(4) ??
                    "-"}
                </TableCell>
              </TableRow>
            ))}
          </React.Fragment>
        ))}
      </TableBody>
    </Table>
  );
}
