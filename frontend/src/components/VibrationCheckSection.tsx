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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Calendar } from "@/components/ui/calendar";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { FormBox } from "@/components/common/FormBox";
import { ChevronDownIcon } from "lucide-react";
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

type MeasureType = "acceleration" | "velocity" | "displacement";

const AXIS_COLORS = { x: "#3b82f6", y: "#22c55e", z: "#ef4444" };
const AXIS_LABELS = { x: "Horizontal X", y: "Axial Y", z: "Vertical Z" };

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

// Which sensor axis actually points along the pump shaft (axial), and the angle
// the sensor was clamped at around the shaft when measuring the radial plane.
// At 90/270 the radial axis "opposite" axialAxis reads Horizontal and Z reads
// Vertical; at 0/180 that's swapped (see Horizontal = r1·sinθ − Z·cosθ /
// Vertical = Z·sinθ + r1·cosθ — at these four angles sin/cos are 0 or ±1, so
// each of H/V is always exactly one raw axis, never a blend of two).
export interface VibrationSensorConfig {
  axialAxis: "x" | "y";
  angle: 0 | 90 | 180 | 270;
}

export const DEFAULT_VIBRATION_SENSOR_CONFIG: VibrationSensorConfig = {
  axialAxis: "y",
  angle: 90,
};

export function normalizeVibrationAxes(
  raw: EngineerVibrationAnalysisPositionData,
  config: VibrationSensorConfig,
): EngineerVibrationAnalysisPositionData {
  const axial = config.axialAxis === "y" ? raw.y : raw.x;
  const radial1 = config.axialAxis === "y" ? raw.x : raw.y;
  const radial2 = raw.z;
  const isNormalQuadrant = config.angle === 90 || config.angle === 270;
  const horizontal = isNormalQuadrant ? radial1 : radial2;
  const vertical = isNormalQuadrant ? radial2 : radial1;
  return { x: horizontal, y: axial, z: vertical };
}

// Lets the engineer pick, before pressing Get Data, how the sensor was actually
// held for this point (which axis ran along the pump shaft, and the angle it
// was clamped at) — shown next to the date picker, not inside the Get Data dialog.
const VibrationSensorConfigFields = ({
  sensorConfig,
  onSensorConfigChange,
}: {
  sensorConfig: VibrationSensorConfig;
  onSensorConfigChange: (patch: Partial<VibrationSensorConfig>) => void;
}) => {
  return (
    <div className="flex gap-2">
      <Select
        value={sensorConfig.axialAxis}
        onValueChange={(value) =>
          onSensorConfigChange({ axialAxis: value as "x" | "y" })
        }
      >
        <SelectTrigger className="h-9 w-[150px] text-xs">
          <SelectValue placeholder="Axial" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="y">Axial = Y (ปกติ)</SelectItem>
          <SelectItem value="x">Axial = X (หันขวาง)</SelectItem>
        </SelectContent>
      </Select>
      <Select
        value={String(sensorConfig.angle)}
        onValueChange={(value) =>
          onSensorConfigChange({
            angle: Number(value) as 0 | 90 | 180 | 270,
          })
        }
      >
        <SelectTrigger className="h-9 w-[110px] text-xs">
          <SelectValue placeholder="มุมวาง" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="0">θ = 0°</SelectItem>
          <SelectItem value="90">θ = 90° (ปกติ)</SelectItem>
          <SelectItem value="180">θ = 180°</SelectItem>
          <SelectItem value="270">θ = 270°</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
};

interface VibrationDialogProps {
  position: string;
  equipmentId: { x_id: string; y_id: string; z_id: string };
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  measureData: any[];
  isFetchingMeasure: boolean;
  isSubmitting: boolean;
  isDateSelected: boolean;
  pickVibeDate: { x: string; y: string; z: string };
  onPickVibeDateChange: (axis: "x" | "y" | "z", value: string) => void;
  onGetData: (
    equipment: { x_id: string; y_id: string; z_id: string },
    date: { x: string; y: string; z: string },
    position: string,
  ) => void;
  onSelectTrigger: (
    id: { x_id: string; y_id: string; z_id: string },
    position: string,
  ) => void;
}

const VibrationDialog = ({
  position,
  equipmentId,
  isOpen,
  onOpenChange,
  measureData,
  isFetchingMeasure,
  isSubmitting,
  isDateSelected,
  pickVibeDate,
  onPickVibeDateChange,
  onSelectTrigger,
  onGetData,
}: VibrationDialogProps) => {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {!isDateSelected ? (
          <Button type="button" disabled>
            Get Data
          </Button>
        ) : (
          <Button
            type="button"
            onClick={() => onSelectTrigger(equipmentId, position)}
            disabled={isFetchingMeasure}
          >
            {isFetchingMeasure ? (
              <>
                <Spinner className="mr-2 h-4 w-4" />
                Loading...
              </>
            ) : (
              "Get Data"
            )}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record</DialogTitle>
          <DialogDescription>
            Vibration check record from sensor
          </DialogDescription>
        </DialogHeader>
        {/* Selection summary */}
        <div className="grid grid-cols-3 gap-2 px-1 pb-1">
          {(["x", "y", "z"] as const).map((axis) => {
            const labels = { x: "Horizontal X", y: "Axial Y", z: "Vertical Z" };
            const selected = pickVibeDate[axis];
            return (
              <div
                key={axis}
                className={`rounded border px-2 py-1.5 text-xs ${
                  selected
                    ? "border-blue-400 bg-blue-50 text-blue-700"
                    : "border-dashed border-muted-foreground/40 text-muted-foreground"
                }`}
              >
                <p className="font-medium">{labels[axis]}</p>
                <p className="truncate">{selected || "Not selected"}</p>
              </div>
            );
          })}
        </div>

        <div className="w-full max-h-[700px] overflow-y-auto flex flex-col gap-4">
          {isFetchingMeasure ? (
            <div className="flex items-center justify-center py-16">
              <Spinner className="h-8 w-8" />
            </div>
          ) : (
            <>
              {/* X Axis */}
              <Table>
                <TableHeader>
                  <header>Horizontal X Axis</header>
                  <TableRow>
                    <TableHead className="text-center">Time</TableHead>
                    <TableHead className="text-center">Value (m/s²)</TableHead>
                    <TableHead className="text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {measureData && measureData[0]?.length > 0 ? (
                    measureData[0].map((data: any, index: number) => {
                      const isSelected = pickVibeDate.x === data.time;
                      return (
                        <TableRow
                          key={index}
                          className={`text-center ${isSelected ? "bg-blue-50" : ""}`}
                        >
                          <TableCell>{data.time}</TableCell>
                          <TableCell>{data.value}</TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant={isSelected ? "default" : "link"}
                              size="sm"
                              onClick={() =>
                                onPickVibeDateChange("x", data.time)
                              }
                            >
                              {isSelected ? "✓ Selected" : "Select"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow className="text-center">
                      <TableCell colSpan={3}>No Data</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              {/* Y Axis */}
              <Table>
                <TableHeader>
                  <header>Axial Y Axis</header>
                  <TableRow>
                    <TableHead className="text-center">Time</TableHead>
                    <TableHead className="text-center">Value (m/s²)</TableHead>
                    <TableHead className="text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {measureData && measureData[1]?.length > 0 ? (
                    measureData[1].map((data: any, index: number) => {
                      const isSelected = pickVibeDate.y === data.time;
                      return (
                        <TableRow
                          key={index}
                          className={`text-center ${isSelected ? "bg-blue-50" : ""}`}
                        >
                          <TableCell>{data.time}</TableCell>
                          <TableCell>{data.value}</TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant={isSelected ? "default" : "link"}
                              size="sm"
                              onClick={() =>
                                onPickVibeDateChange("y", data.time)
                              }
                            >
                              {isSelected ? "✓ Selected" : "Select"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow className="text-center">
                      <TableCell colSpan={3}>No Data</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              {/* Z Axis */}
              <Table>
                <TableHeader>
                  <header>Vertical Z Axis</header>
                  <TableRow>
                    <TableHead className="text-center">Time</TableHead>
                    <TableHead className="text-center">Value (m/s²)</TableHead>
                    <TableHead className="text-center">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {measureData && measureData[2]?.length > 0 ? (
                    measureData[2].map((data: any, index: number) => {
                      const isSelected = pickVibeDate.z === data.time;
                      return (
                        <TableRow
                          key={index}
                          className={`text-center ${isSelected ? "bg-blue-50" : ""}`}
                        >
                          <TableCell>{data.time}</TableCell>
                          <TableCell>{data.value}</TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant={isSelected ? "default" : "link"}
                              size="sm"
                              onClick={() =>
                                onPickVibeDateChange("z", data.time)
                              }
                            >
                              {isSelected ? "✓ Selected" : "Select"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  ) : (
                    <TableRow className="text-center">
                      <TableCell colSpan={3}>No Data</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </>
          )}
        </div>
        <DialogFooter className="w-full flex justify-between">
          <Button
            type="button"
            disabled={isSubmitting}
            onClick={() =>
              onGetData(
                equipmentId,
                { x: pickVibeDate.x, y: pickVibeDate.y, z: pickVibeDate.z },
                position,
              )
            }
          >
            {isSubmitting ? (
              <>
                <Spinner className="mr-2 h-4 w-4" />
                Loading...
              </>
            ) : (
              "Submit"
            )}
          </Button>
          <DialogClose asChild>
            <Button type="button">Close</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const POSITIONS = ["pump_nde", "pump_de", "motor_nde", "motor_de"] as const;
type Position = (typeof POSITIONS)[number];

const POSITION_LABELS: Record<Position, string> = {
  pump_nde: "Pump PE (NDE)",
  pump_de: "Pump CE (DE)",
  motor_nde: "Motor NDE",
  motor_de: "Motor DE",
};

export interface VibrationCheckSectionProps {
  /** Fired whenever the computed Horizontal/Vertical/Axial data changes, so a
   * parent (e.g. the engineer report form) can read it when it submits. */
  onVibrationAnalysisDataChange?: (
    data: Record<Position, EngineerVibrationAnalysisPositionData | null>,
  ) => void;
  /** Previously saved check (from an existing report) to auto-load graphs/values for on mount. */
  savedVibeData?: Partial<EngineerReportCheckVibe> | null;
}

export function VibrationCheckSection({
  onVibrationAnalysisDataChange,
  savedVibeData,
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
    Record<string, VibrationSensorConfig>
  >({
    pump_nde: { ...DEFAULT_VIBRATION_SENSOR_CONFIG },
    pump_de: { ...DEFAULT_VIBRATION_SENSOR_CONFIG },
    motor_nde: { ...DEFAULT_VIBRATION_SENSOR_CONFIG },
    motor_de: { ...DEFAULT_VIBRATION_SENSOR_CONFIG },
  });
  const updateVibrationSensorConfig = (
    position: string,
    patch: Partial<VibrationSensorConfig>,
  ) => {
    setVibrationSensorConfig((prev) => ({
      ...prev,
      [position]: { ...prev[position], ...patch },
    }));
  };
  const [openDatePicker, setOpenDatePicker] = useState<any>({
    pump_nde: false,
    pump_de: false,
    motor_nde: false,
    motor_de: false,
  });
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
  ) => {
    const data_out = [
      {
        node_code: "",
        node_id: id.x_id,
        data_index: 20,
        start_time: pickDate[position],
        end_time: formattedTomorrowDateTime,
        page_index: 1,
        page_size: 1000,
      },
      {
        node_code: "",
        node_id: id.y_id,
        data_index: 20,
        start_time: pickDate[`${position}`],
        end_time: formattedTomorrowDateTime,
        page_index: 1,
        page_size: 1000,
      },
      {
        node_code: "",
        node_id: id.z_id,
        data_index: 20,
        start_time: pickDate[`${position}`],
        end_time: formattedTomorrowDateTime,
        page_index: 1,
        page_size: 1000,
      },
    ];
    setFetchingMeasurePosition(position);
    getAllMeasureDataFromMars.mutate(data_out, {
      onSuccess: (data) => {
        setMARSMeasureData((prev) => ({ ...prev, [position]: data }));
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
    getAnalysisData.mutate(data_out, {
      onSuccess: (data) => {
        const normalized = normalizeVibrationAxes(
          data,
          vibrationSensorConfig[position] ?? DEFAULT_VIBRATION_SENSOR_CONFIG,
        );
        setVibrationAnalysisData((prev) => ({
          ...prev,
          [position]: normalized,
        }));
        setDialogOpen((prev: any) => ({ ...prev, [position]: false }));
      },
      onError: () => {
        setDialogOpen((prev: any) => ({ ...prev, [position]: false }));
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
      oldestDate: [x, y, z].filter(Boolean).sort()[0] || "",
    }));

    const toFetch = positions.filter(({ x, y, z }) => x && y && z);

    if (toFetch.length === 0) return;

    setIsAutoLoadingVibe(true);

    Promise.all(
      toFetch.map(({ position, x, y, z }) => {
        const payload = [
          {
            node_code: "",
            node_id: MARSEquipmentData.x_id,
            data_index: 20,
            time: x as string,
          },
          {
            node_code: "",
            node_id: MARSEquipmentData.y_id,
            data_index: 20,
            time: y as string,
          },
          {
            node_code: "",
            node_id: MARSEquipmentData.z_id,
            data_index: 20,
            time: z as string,
          },
        ];
        return getAnalysisDataApi(payload).then((data) => ({
          position,
          data: normalizeVibrationAxes(
            data,
            vibrationSensorConfig[position] ?? DEFAULT_VIBRATION_SENSOR_CONFIG,
          ),
        }));
      }),
    )
      .then((results) => {
        setVibrationAnalysisData((prev) => {
          const next = { ...prev };
          results.forEach(({ position, data }) => {
            (next as any)[position] = data;
          });
          return next;
        });
        setPickDate((prev: any) => ({
          ...prev,
          pump_nde:
            selectDate.find((d) => d.position === "pump_nde")?.oldestDate ||
            "",
          pump_de:
            selectDate.find((d) => d.position === "pump_de")?.oldestDate ||
            "",
          motor_nde:
            selectDate.find((d) => d.position === "motor_nde")?.oldestDate ||
            "",
          motor_de:
            selectDate.find((d) => d.position === "motor_de")?.oldestDate ||
            "",
        }));
      })
      .catch((err) => {
        console.error("Auto-load vibration graphs failed:", err);
      })
      .finally(() => {
        setIsAutoLoadingVibe(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [MARSEquipmentData.x_id, savedVibeData?.check_id]);

  const renderPoint = (position: Position) => (
    <div key={position}>
      {MARSEquipmentData !== null && (
        <div className="w-full flex flex-col gap-4">
          <div className="w-full flex flex-col gap-4 items-start justify-start">
            <Label htmlFor="date">{POSITION_LABELS[position]}</Label>
            <div className="w-full flex gap-2">
              <Popover
                open={openDatePicker[position]}
                onOpenChange={(open) =>
                  setOpenDatePicker({
                    ...openDatePicker,
                    [position]: open,
                  })
                }
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    id="date"
                    className="w-full justify-between font-normal"
                  >
                    {pickDate[position]
                      ? new Date(pickDate[position]).toLocaleDateString(
                          "en-GB",
                        )
                      : "Select date"}
                    <ChevronDownIcon />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="bg-white overflow-hidden p-2"
                  align="start"
                >
                  <Calendar
                    mode="single"
                    className="w-full"
                    selected={new Date(pickDate[position] ?? "")}
                    captionLayout="dropdown"
                    onSelect={(date: any) => {
                      handleDatePickFormatChange(date, position);
                      setOpenDatePicker({
                        ...openDatePicker,
                        [position]: false,
                      });
                    }}
                  />
                </PopoverContent>
              </Popover>
              <VibrationSensorConfigFields
                sensorConfig={vibrationSensorConfig[position]}
                onSensorConfigChange={(patch) =>
                  updateVibrationSensorConfig(position, patch)
                }
              />
              <VibrationDialog
                position={position}
                equipmentId={MARSEquipmentData}
                isOpen={dialogOpen[position]}
                onOpenChange={(open) =>
                  setDialogOpen({ ...dialogOpen, [position]: open })
                }
                measureData={MARSMeasureData[position]}
                isFetchingMeasure={
                  getAllMeasureDataFromMars.isPending &&
                  fetchingMeasurePosition === position
                }
                isSubmitting={getAnalysisData.isPending}
                isDateSelected={pickDate[position] !== ""}
                pickVibeDate={pickVibeDate[position]}
                onPickVibeDateChange={(axis, value) =>
                  setPickVibeDate((prev) => ({
                    ...prev,
                    [position]: {
                      ...prev[position],
                      [axis]: value,
                    },
                  }))
                }
                onSelectTrigger={handleSelectCordinate}
                onGetData={handleGetVibrationData}
              />
            </div>
          </div>
          {vibrationAnalysisData[position] && (
            <Collapsible>
              <CollapsibleTrigger className="w-full border-y-2 py-2 hover:bg-secondary/50 data-[state=open]:bg-secondary/50">
                Vibration Graphs
              </CollapsibleTrigger>
              <CollapsibleContent className="border-b-2 pb-12">
                <VibrationGraphs
                  data={vibrationAnalysisData[position]!}
                  selectedAxes={selectedVibAxes[position]}
                  onToggleAxis={(axis) => handleToggleVibAxis(position, axis)}
                />
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      )}
    </div>
  );

  return (
    <FormBox field="Vibration Check">
      <div className="flex flex-col gap-4">
        {isAutoLoadingVibe && (
          <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
            <Spinner className="h-4 w-4" />
            Loading vibration data...
          </div>
        )}
        {renderPoint("pump_nde")}
        {renderPoint("pump_de")}
        {renderPoint("motor_de")}
        {renderPoint("motor_nde")}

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
    </FormBox>
  );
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
