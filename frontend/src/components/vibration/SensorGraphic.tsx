import type { SVGProps } from "react";

/*
 * K-Monitoring vibration sensor, drawn from the 54.5 × 88.6 × 25.8 mm drawing.
 * Units: 1 unit ≈ 1.78 mm (body is 50 units tall).
 * Origin (0,0) = centre of the stud base; the sensor stands "up" along −y,
 * so rotating the <g> rotates the sensor around its mounting point.
 * Axes: Z = along the stud (away from the machine), Y = across the 54.5 mm width,
 * X = out of the screen face.
 */

export const SENSOR_FRONT_PATH =
  "M -9 -6.5 C -13.5 -6.5 -15.25 -9 -15.25 -13.5 L -15.25 -19 C -15.25 -25 -12.6 -29 -12.2 -35 L -11.7 -46.5 C -11.6 -49 -10 -50 -7.5 -50 L 7.5 -50 C 10 -50 11.6 -49 11.7 -46.5 L 12.2 -35 C 12.6 -29 15.25 -25 15.25 -19 L 15.25 -13.5 C 15.25 -9 13.5 -6.5 9 -6.5 Z";

const SENSOR_PANEL_PATH =
  "M -8.5 -47.5 L 8.5 -47.5 Q 9.5 -47.5 9.5 -46.5 L 9.8 -27 C 10 -23 11 -21 12 -19.5 L -12 -19.5 C -11 -21 -10 -23 -9.8 -27 L -9.5 -46.5 Q -9.5 -47.5 -8.5 -47.5 Z";

export const SENSOR_SIDE_PATH =
  "M -7.2 -8 L -7.2 -48 Q -7.2 -50 -5.2 -50 L 5.6 -50 Q 7.2 -50 7.2 -48.4 L 7.2 -8 Q 7.2 -6.5 5.7 -6.5 L -5.7 -6.5 Q -7.2 -6.5 -7.2 -8 Z";

const Stud = () => (
  <rect x={-5.75} y={-6.5} width={11.5} height={6.5} fill="#c3cad3" stroke="#6b7380" strokeWidth={0.6} />
);

/** Screen side of the sensor (looking along −X). Y points right, Z up. */
export function SensorFront(props: SVGProps<SVGGElement>) {
  return (
    <g {...props}>
      <Stud />
      <path d={SENSOR_FRONT_PATH} fill="#1b1d22" stroke="#000" strokeWidth={0.8} />
      <path d={SENSOR_PANEL_PATH} fill="#2a2f37" />
      <circle cx={-4} cy={-41} r={2.7} fill="none" stroke="#e8ebef" strokeWidth={0.5} />
      <circle cx={4} cy={-41} r={2.7} fill="none" stroke="#e8ebef" strokeWidth={0.5} />
      <path d="M -5.2 -40.3 L -4 -41.7 L -2.8 -40.3" fill="none" stroke="#fff" strokeWidth={0.6} />
      <rect x={3.2} y={-41.8} width={1.6} height={1.6} fill="#fff" />
      <rect x={-4.6} y={-34.5} width={9.2} height={9} rx={0.6} fill="#454d59" />
      <line x1={-15.2} y1={-15.3} x2={15.2} y2={-15.3} stroke="#000" strokeWidth={0.5} />
      <polygon points="-5.8,-12.6 5.8,-12.6 4.8,-9.2 -4.8,-9.2" fill="#9a7748" stroke="#5c4423" strokeWidth={0.3} />
    </g>
  );
}

/** Narrow side of the sensor (looking along +Y). Screen faces right (+X), Z up. */
export function SensorSide(props: SVGProps<SVGGElement>) {
  return (
    <g {...props}>
      <Stud />
      <path d={SENSOR_SIDE_PATH} fill="#1b1d22" stroke="#000" strokeWidth={0.8} />
      <path d="M 1.2 -50 L 1.2 -28 C 1.2 -24 3.5 -21.5 7.2 -21" fill="none" stroke="#4a515c" strokeWidth={0.7} />
      <line x1={-7.2} y1={-15.3} x2={7.2} y2={-15.3} stroke="#4a515c" strokeWidth={0.6} />
      <rect x={-2} y={-8.6} width={4} height={1.1} fill="#4a515c" />
    </g>
  );
}

/** Flat silhouette used as a status marker on the pump drawing. */
export function SensorMarker({ fill, ...props }: SVGProps<SVGGElement> & { fill: string }) {
  return (
    <g {...props}>
      <rect x={-5.75} y={-6.5} width={11.5} height={6.5} fill="#8f98a5" />
      <path d={SENSOR_FRONT_PATH} fill={fill} />
      <rect x={-6} y={-45} width={12} height={20} rx={2} fill="#fff" opacity={0.28} />
    </g>
  );
}
