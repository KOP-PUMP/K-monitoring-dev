import type {
  EngineerReportCheckVibe,
  EngineerVibrationAnalysisPositionData,
} from "@/types/amalytic/report_check_data";

export const POSITIONS = ["pump_nde", "pump_de", "motor_nde", "motor_de"] as const;
export type Position = (typeof POSITIONS)[number];

export const POSITION_LABELS: Record<Position, string> = {
  pump_nde: "Pump PE (NDE)",
  pump_de: "Pump CE (DE)",
  motor_nde: "Motor NDE",
  motor_de: "Motor DE",
};

export type RawAxis = "x" | "y" | "z";
export type Plane = "horizontal" | "axial" | "vertical";

// Which sensor axis actually points along the pump shaft (axial), and the angle
// the sensor was clamped at around the shaft when measuring the radial plane.
// θ is read on the pump END VIEW: 0° = right side, 90° = top, 180° = left, 270° = bottom.
// 270° maps the axes like 90° (only the sign flips, and RMS ignores sign).
// At 90 the radial axis "opposite" axialAxis reads Horizontal and Z reads
// Vertical; at 0/180 that's swapped (see Horizontal = r1·sinθ − Z·cosθ /
// Vertical = Z·sinθ + r1·cosθ — at these four angles sin/cos are 0 or ±1, so
// each of H/V is always exactly one raw axis, never a blend of two).
export interface VibrationSensorConfig {
  axialAxis: "x" | "y";
  angle: 0 | 90 | 180 | 270;
}

export const SENSOR_ANGLES = [0, 90, 180, 270] as const;

export const DEFAULT_VIBRATION_SENSOR_CONFIG: VibrationSensorConfig = {
  axialAxis: "y",
  angle: 90,
};

/** Which raw sensor axis ends up in each plane for a given placement. */
export function getAxisMapping(config: VibrationSensorConfig): Record<Plane, RawAxis> {
  const radial1: RawAxis = config.axialAxis === "y" ? "x" : "y";
  const isNormalQuadrant = config.angle === 90 || config.angle === 270;
  return {
    axial: config.axialAxis,
    horizontal: isNormalQuadrant ? radial1 : "z",
    vertical: isNormalQuadrant ? "z" : radial1,
  };
}

/** True when the mapping differs from the plain X→H, Y→A, Z→V reading. */
export function isAxisSwapped(config: VibrationSensorConfig): boolean {
  const m = getAxisMapping(config);
  return !(m.horizontal === "x" && m.axial === "y" && m.vertical === "z");
}

export function isDefaultSensorConfig(config: VibrationSensorConfig): boolean {
  return (
    config.axialAxis === DEFAULT_VIBRATION_SENSOR_CONFIG.axialAxis &&
    config.angle === DEFAULT_VIBRATION_SENSOR_CONFIG.angle
  );
}

export function formatSensorConfig(config: VibrationSensorConfig): string {
  return `Axial = ${config.axialAxis.toUpperCase()} · θ = ${config.angle}°`;
}

/** Re-orders the raw x/y/z from MARS into x = Horizontal, y = Axial, z = Vertical. */
export function normalizeVibrationAxes(
  raw: EngineerVibrationAnalysisPositionData,
  config: VibrationSensorConfig,
): EngineerVibrationAnalysisPositionData {
  const m = getAxisMapping(config);
  return { x: raw[m.horizontal], y: raw[m.axial], z: raw[m.vertical] };
}

export const PLANE_META: Record<
  Plane,
  { label: string; th: string; color: string; text: string }
> = {
  horizontal: { label: "Horizontal", th: "แนวนอน", color: "#2563eb", text: "#1d4ed8" },
  axial: { label: "Axial", th: "แนวแกนเพลา", color: "#15803d", text: "#166534" },
  vertical: { label: "Vertical", th: "แนวตั้ง", color: "#c2410c", text: "#9a3412" },
};

export const PLANE_ORDER: Plane[] = ["horizontal", "axial", "vertical"];

export function planeOfRawAxis(config: VibrationSensorConfig, axis: RawAxis): Plane {
  const m = getAxisMapping(config);
  return PLANE_ORDER.find((p) => m[p] === axis) ?? "axial";
}

/* ------------------------------------------------------------------ */
/* Saving / restoring the placement with a report                     */
/* ------------------------------------------------------------------ */

/** Placement saved with a report; missing / old reports fall back to the default. */
export function readSavedSensorConfig(
  saved: Partial<EngineerReportCheckVibe> | null | undefined,
  position: Position,
): VibrationSensorConfig {
  const axial = saved?.[`${position}_axial_axis` as const];
  const angle = saved?.[`${position}_sensor_angle` as const];
  return {
    axialAxis: axial === "x" || axial === "y" ? axial : DEFAULT_VIBRATION_SENSOR_CONFIG.axialAxis,
    angle: (SENSOR_ANGLES as readonly number[]).includes(Number(angle))
      ? (Number(angle) as VibrationSensorConfig["angle"])
      : DEFAULT_VIBRATION_SENSOR_CONFIG.angle,
  };
}

/** Report fields for the placement of every point. */
export function sensorConfigToSavedFields(
  configs: Partial<Record<Position, VibrationSensorConfig>>,
): Partial<EngineerReportCheckVibe> {
  const out: Partial<EngineerReportCheckVibe> = {};
  POSITIONS.forEach((p) => {
    const c = configs[p] ?? DEFAULT_VIBRATION_SENSOR_CONFIG;
    out[`${p}_axial_axis`] = c.axialAxis;
    out[`${p}_sensor_angle`] = c.angle;
  });
  return out;
}

/**
 * The report stores record times per PLANE (x_date = Horizontal, y_date = Axial,
 * z_date = Vertical, taken from the already-swapped data). MARS looks records up
 * per sensor NODE, so map them back to the raw x / y / z node they came from.
 */
export function savedPlaneTimesToRawTimes(
  config: VibrationSensorConfig,
  planeTimes: { x?: string | null; y?: string | null; z?: string | null },
): { x: string; y: string; z: string } {
  const byPlane: Record<Plane, string> = {
    horizontal: planeTimes.x ?? "",
    axial: planeTimes.y ?? "",
    vertical: planeTimes.z ?? "",
  };
  const m = getAxisMapping(config);
  const out = { x: "", y: "", z: "" };
  PLANE_ORDER.forEach((plane) => {
    out[m[plane]] = byPlane[plane];
  });
  return out;
}
