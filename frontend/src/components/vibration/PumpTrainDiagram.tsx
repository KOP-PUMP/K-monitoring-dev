import { useId } from "react";
import { SensorMarker } from "./SensorGraphic";
import {
  POSITION_LABELS,
  type Position,
  type VibrationSensorConfig,
} from "./sensorConfig";

// Measurement points on the side view, left → right: motor, coupling, pump.
// px/top = where the sensor sits on the drawing; lx = where its label button sits.
export const DIAGRAM_POINTS: {
  position: Position;
  badge: string;
  px: number;
  top: number;
  lx: number;
}[] = [
  { position: "motor_nde", badge: "A", px: 146, top: 132, lx: 195 },
  { position: "motor_de", badge: "B", px: 447, top: 138, lx: 420 },
  { position: "pump_de", badge: "C", px: 668, top: 150, lx: 645 },
  { position: "pump_nde", badge: "D", px: 744, top: 150, lx: 870 },
];

export const POINT_COLORS = {
  empty: "#9aa1ad",
  active: "#1d5fd6",
  loaded: "#15803d",
};

// Pump: cast red. Motor: blue. Shafts / coupling: steel.
const PUMP_LINE = "#5e140b";
const PUMP_DARK = "#7d1a0e";
const PUMP_MID = "#b02a19";
const MOTOR_LINE = "#161a4f";
const MOTOR_DARK = "#2a2e7c";
const MOTOR_MID = "#3d43a3";
const STEEL_LINE = "#5b6270";
const BASE = "#4b5563";
const BASE_DARK = "#374151";
const CENTRE = "#111827";

interface PumpTrainDiagramProps {
  activePosition: Position | null;
  loaded: Record<Position, boolean>;
  configs: Record<string, VibrationSensorConfig>;
  onSelect: (position: Position) => void;
}

/**
 * Side view of a motor (left) coupled to an end-suction pump (right), with one clickable
 * sensor per measurement point.
 */
export function PumpTrainDiagram({
  activePosition,
  loaded,
  configs,
  onSelect,
}: PumpTrainDiagramProps) {
  const uid = useId().replace(/:/g, "");
  const gPump = `ptPump${uid}`;
  const gMotor = `ptMotor${uid}`;
  const gSteel = `ptSteel${uid}`;
  const gCowl = `ptCowl${uid}`;
  const pump = `url(#${gPump})`;
  const motor = `url(#${gMotor})`;
  const steel = `url(#${gSteel})`;

  const colorOf = (p: Position) =>
    loaded[p] ? POINT_COLORS.loaded : activePosition === p ? POINT_COLORS.active : POINT_COLORS.empty;

  const finYs = Array.from({ length: 14 }, (_, i) => 134 + i * 14);
  const grilleXs = Array.from({ length: 8 }, (_, i) => 978 + i * 10);

  return (
    <div className="w-full flex flex-col gap-3">
      <div className="w-full overflow-x-auto">
        <div className="relative min-w-[820px]">
          <svg
            viewBox="0 0 1100 412"
            className="block w-full h-auto"
            role="img"
            aria-label="Pump and motor side view with four vibration measurement points A to D"
          >
            <defs>
              <linearGradient id={gPump} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f07a62" />
                <stop offset="0.3" stopColor="#c8321f" />
                <stop offset="1" stopColor="#7d1a0e" />
              </linearGradient>
              <linearGradient id={gMotor} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#8188e6" />
                <stop offset="0.3" stopColor="#444bb0" />
                <stop offset="1" stopColor="#23266a" />
              </linearGradient>
              <linearGradient id={gSteel} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#f4f6f8" />
                <stop offset="0.45" stopColor="#c3cad3" />
                <stop offset="1" stopColor="#7a828f" />
              </linearGradient>
              <linearGradient id={gCowl} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#3d43a3" />
                <stop offset="0.5" stopColor="#5a61c8" />
                <stop offset="1" stopColor="#2a2e7c" />
              </linearGradient>
            </defs>

            {/* The machine is drawn pump-left and mirrored so the motor sits on the left. */}
            <g transform="translate(1100 0) scale(-1 1)">
            {/* ===== baseplate ===== */}
            <rect x={30} y={352} width={1040} height={12} rx={2} fill={BASE} stroke={BASE_DARK} strokeWidth={1.5} />
            <rect x={40} y={364} width={1020} height={14} fill={BASE_DARK} />
            <line x1={32} y1={354} x2={1068} y2={354} stroke="#9ca3af" strokeWidth={1} opacity={0.6} />
            {[70, 300, 520, 760, 1030].map((x) => (
              <circle key={x} cx={x} cy={358} r={3} fill="#1f2937" />
            ))}

            {/* ===== PUMP ===== */}
            {/* casing foot */}
            <path d="M108 318 h112 l10 34 h-132 Z" fill={PUMP_DARK} stroke={PUMP_LINE} strokeWidth={1.5} />
            <rect x={112} y={344} width={14} height={8} fill="#1f2937" />
            <rect x={204} y={344} width={14} height={8} fill="#1f2937" />
            {/* suction nozzle + flange */}
            <rect x={64} y={178} width={42} height={104} fill={pump} stroke={PUMP_LINE} strokeWidth={2} />
            <rect x={44} y={152} width={22} height={156} rx={4} fill={PUMP_MID} stroke={PUMP_LINE} strokeWidth={2} />
            <line x1={48} y1={156} x2={48} y2={304} stroke="#f0a090" strokeWidth={1.5} opacity={0.6} />
            {[162, 196, 264, 298].map((y) => (
              <rect key={y} x={36} y={y - 4} width={9} height={8} rx={1} fill={steel} stroke={STEEL_LINE} strokeWidth={0.8} />
            ))}
            {/* volute casing */}
            <path
              d="M100 140 Q100 110 130 108 L206 108 Q240 110 242 146 L246 300 Q244 332 212 334 L132 334 Q98 332 98 300 Z"
              fill={pump}
              stroke={PUMP_LINE}
              strokeWidth={2}
            />
            <path d="M118 126 Q120 118 132 118 L200 118" fill="none" stroke="#ffb3a3" strokeWidth={2} opacity={0.55} />
            <g stroke={PUMP_LINE} strokeWidth={1.4} opacity={0.35}>
              <line x1={132} y1={126} x2={132} y2={322} />
              <line x1={172} y1={122} x2={172} y2={326} />
              <line x1={212} y1={126} x2={212} y2={322} />
            </g>
            <circle cx={170} cy={322} r={4} fill={steel} stroke={STEEL_LINE} strokeWidth={0.8} />
            <path d="M150 258 l10 -10 l10 10" fill="none" stroke="#ffd2c8" strokeWidth={2} opacity={0.6} />
            {/* discharge nozzle + flange */}
            <rect x={140} y={90} width={56} height={24} fill={pump} stroke={PUMP_LINE} strokeWidth={2} />
            <rect x={128} y={76} width={80} height={15} rx={2} fill={PUMP_MID} stroke={PUMP_LINE} strokeWidth={2} />
            {[136, 158, 178, 200].map((x) => (
              <rect key={x} x={x - 4} y={70} width={8} height={7} rx={1} fill={steel} stroke={STEEL_LINE} strokeWidth={0.8} />
            ))}
            {/* casing / cover split flange with bolts */}
            <rect x={236} y={124} width={16} height={202} rx={3} fill={PUMP_MID} stroke={PUMP_LINE} strokeWidth={1.6} />
            {[140, 175, 210, 245, 280, 312].map((y) => (
              <circle key={y} cx={244} cy={y} r={3.4} fill="#3b0c06" />
            ))}
            {/* bracket with open window (shaft + seal visible) */}
            <rect x={252} y={158} width={84} height={144} rx={6} fill={pump} stroke={PUMP_LINE} strokeWidth={2} />
            <rect x={263} y={176} width={62} height={108} rx={12} fill="#2b0f0a" />
            <rect x={252} y={222} width={84} height={16} fill={steel} stroke={STEEL_LINE} strokeWidth={0.8} />
            <rect x={263} y={204} width={20} height={52} rx={2} fill={steel} stroke={STEEL_LINE} strokeWidth={1} />
            <rect x={283} y={212} width={8} height={36} fill="#9aa3ae" />
            {/* bearing housing */}
            <path d="M362 300 h64 l10 52 h-84 Z" fill={PUMP_DARK} stroke={PUMP_LINE} strokeWidth={1.5} />
            <rect x={366} y={344} width={12} height={8} fill="#1f2937" />
            <rect x={410} y={344} width={12} height={8} fill="#1f2937" />
            <rect x={334} y={150} width={118} height={152} rx={10} fill={pump} stroke={PUMP_LINE} strokeWidth={2} />
            <path d="M344 162 Q346 156 356 156 L440 156" fill="none" stroke="#ffb3a3" strokeWidth={2} opacity={0.55} />
            <g stroke={PUMP_LINE} strokeWidth={1.3} opacity={0.35}>
              <line x1={338} y1={176} x2={448} y2={176} />
              <line x1={338} y1={282} x2={448} y2={282} />
              <line x1={372} y1={160} x2={372} y2={296} />
              <line x1={414} y1={160} x2={414} y2={296} />
            </g>
            <rect x={381} y={138} width={22} height={14} rx={2} fill={PUMP_MID} stroke={PUMP_LINE} strokeWidth={1.4} />
            <rect x={385} y={129} width={14} height={10} rx={2} fill={steel} stroke={STEEL_LINE} strokeWidth={0.8} />
            <circle cx={393} cy={262} r={10} fill="#e5edf5" stroke={PUMP_LINE} strokeWidth={1.6} />
            <circle cx={393} cy={264} r={5} fill="#7fa8d6" opacity={0.8} />
            <circle cx={426} cy={292} r={3.2} fill={steel} stroke={STEEL_LINE} strokeWidth={0.6} />
            {/* DE bearing cover + shaft end */}
            <rect x={452} y={176} width={16} height={108} rx={4} fill={PUMP_MID} stroke={PUMP_LINE} strokeWidth={1.6} />
            <rect x={468} y={221} width={38} height={18} fill={steel} stroke={STEEL_LINE} strokeWidth={0.8} />

            {/* ===== COUPLING (exposed) ===== */}
            <rect x={504} y={194} width={42} height={72} rx={6} fill={steel} stroke={STEEL_LINE} strokeWidth={1.4} />
            <g stroke={STEEL_LINE} strokeWidth={1} opacity={0.7}>
              <line x1={516} y1={196} x2={516} y2={264} />
              <line x1={532} y1={196} x2={532} y2={264} />
            </g>
            <rect x={546} y={206} width={24} height={48} fill="#9aa3ae" stroke={STEEL_LINE} strokeWidth={1.2} />
            <line x1={558} y1={206} x2={558} y2={254} stroke="#e5e7eb" strokeWidth={1.4} opacity={0.7} />
            <rect x={570} y={194} width={42} height={72} rx={6} fill={steel} stroke={STEEL_LINE} strokeWidth={1.4} />
            <g stroke={STEEL_LINE} strokeWidth={1} opacity={0.7}>
              <line x1={584} y1={196} x2={584} y2={264} />
              <line x1={600} y1={196} x2={600} y2={264} />
            </g>
            <rect x={612} y={221} width={24} height={18} fill={steel} stroke={STEEL_LINE} strokeWidth={0.8} />

            {/* ===== MOTOR ===== */}
            {/* feet */}
            <path d="M690 336 h82 l6 16 h-94 Z" fill={MOTOR_DARK} stroke={MOTOR_LINE} strokeWidth={1.4} />
            <path d="M852 336 h82 l6 16 h-94 Z" fill={MOTOR_DARK} stroke={MOTOR_LINE} strokeWidth={1.4} />
            {[700, 760, 862, 922].map((x) => (
              <rect key={x} x={x} y={344} width={10} height={8} fill="#111827" />
            ))}
            {/* DE end shield */}
            <rect x={636} y={138} width={36} height={184} rx={10} fill={motor} stroke={MOTOR_LINE} strokeWidth={2} />
            <rect x={629} y={198} width={11} height={64} rx={3} fill={MOTOR_MID} stroke={MOTOR_LINE} strokeWidth={1.4} />
            {[154, 306].map((y) => (
              <circle key={y} cx={654} cy={y} r={3.2} fill="#0f1240" />
            ))}
            {/* stator frame with cooling fins */}
            <rect x={668} y={118} width={278} height={220} rx={16} fill={motor} stroke={MOTOR_LINE} strokeWidth={2} />
            <g strokeWidth={1.4}>
              {finYs.map((y) => (
                <g key={y}>
                  <line x1={678} y1={y} x2={936} y2={y} stroke={MOTOR_LINE} opacity={0.55} />
                  <line x1={678} y1={y + 2} x2={936} y2={y + 2} stroke="#ffffff" opacity={0.14} />
                </g>
              ))}
            </g>
            <rect x={700} y={118} width={9} height={220} fill={MOTOR_MID} opacity={0.75} />
            <rect x={906} y={118} width={9} height={220} fill={MOTOR_MID} opacity={0.75} />
            {/* nameplate */}
            <rect x={772} y={252} width={72} height={42} rx={2} fill="#dfe3ea" stroke={MOTOR_LINE} strokeWidth={1} />
            <g stroke="#9ca3af" strokeWidth={1.2}>
              <line x1={780} y1={262} x2={836} y2={262} />
              <line x1={780} y1={271} x2={826} y2={271} />
              <line x1={780} y1={280} x2={832} y2={280} />
            </g>
            {/* terminal box + cable glands */}
            <rect x={730} y={98} width={140} height={22} rx={3} fill={MOTOR_MID} stroke={MOTOR_LINE} strokeWidth={1.6} />
            <rect x={742} y={74} width={116} height={26} rx={4} fill={motor} stroke={MOTOR_LINE} strokeWidth={1.8} />
            <line x1={744} y1={82} x2={856} y2={82} stroke={MOTOR_LINE} strokeWidth={1} opacity={0.6} />
            {[750, 850].map((x) => (
              <circle key={x} cx={x} cy={91} r={2.6} fill="#0f1240" />
            ))}
            {[772, 828].map((x) => (
              <g key={x}>
                <circle cx={x} cy={109} r={7.5} fill={steel} stroke={STEEL_LINE} strokeWidth={1} />
                <circle cx={x} cy={109} r={3} fill="#4b5563" />
              </g>
            ))}
            {/* lifting eye */}
            <rect x={897} y={110} width={16} height={9} rx={2} fill={steel} stroke={STEEL_LINE} strokeWidth={0.8} />
            <circle cx={905} cy={101} r={8.5} fill="none" stroke={steel} strokeWidth={4.5} />
            <circle cx={905} cy={101} r={8.5} fill="none" stroke={STEEL_LINE} strokeWidth={0.8} />
            {/* NDE end shield */}
            <rect x={944} y={132} width={24} height={196} rx={8} fill={MOTOR_MID} stroke={MOTOR_LINE} strokeWidth={1.8} />
            {/* fan cowl with grille */}
            <rect x={966} y={144} width={92} height={172} rx={24} fill={`url(#${gCowl})`} stroke={MOTOR_LINE} strokeWidth={2} />
            <g stroke={MOTOR_LINE} strokeWidth={2.2} opacity={0.65} strokeLinecap="round">
              {grilleXs.map((x) => (
                <line key={x} x1={x} y1={168} x2={x} y2={292} />
              ))}
            </g>
            <rect x={972} y={226} width={80} height={8} rx={4} fill={MOTOR_DARK} opacity={0.7} />

            {/* shaft centre line */}
            <line x1={30} y1={230} x2={1070} y2={230} stroke={CENTRE} strokeWidth={1} strokeDasharray="18 4 3 4" opacity={0.45} />

            {/* part bands */}
            <g stroke="#7a828f" strokeWidth={1} fill="none">
              <line x1={36} y1={388} x2={468} y2={388} />
              <line x1={36} y1={381} x2={36} y2={395} />
              <line x1={468} y1={381} x2={468} y2={395} />
              <line x1={504} y1={388} x2={612} y2={388} />
              <line x1={504} y1={381} x2={504} y2={395} />
              <line x1={612} y1={381} x2={612} y2={395} />
              <line x1={629} y1={388} x2={1058} y2={388} />
              <line x1={629} y1={381} x2={629} y2={395} />
              <line x1={1058} y1={381} x2={1058} y2={395} />
            </g>
            </g>
            <g fontSize={11} fontWeight={600} fill="#4a5160" textAnchor="middle" letterSpacing={1}>
              <text x={256} y={408}>MOTOR</text>
              <text x={542} y={408}>COUPLING</text>
              <text x={848} y={408}>PUMP</text>
            </g>

            {/* leader lines + sensors */}
            {DIAGRAM_POINTS.map((p) => {
              const col = colorOf(p.position);
              const solid = loaded[p.position] || activePosition === p.position;
              return (
                <g key={p.position}>
                  <polyline
                    points={`${p.lx},66 ${p.lx},78 ${p.px},78 ${p.px},${p.top - 31}`}
                    fill="none"
                    stroke={col}
                    strokeWidth={1.6}
                    strokeDasharray={solid ? undefined : "4 4"}
                  />
                  <rect x={p.px - 12} y={p.top - 31} width={24} height={31} rx={5} fill="#fff" />
                  <SensorMarker fill={col} transform={`translate(${p.px} ${p.top}) scale(0.55)`} />
                </g>
              );
            })}
          </svg>

          {/* clickable point labels */}
          {DIAGRAM_POINTS.map((p) => {
            const isActive = activePosition === p.position;
            const isLoaded = loaded[p.position];
            const cfg = configs[p.position];
            return (
              <button
                key={p.position}
                type="button"
                onClick={() => onSelect(p.position)}
                aria-label={`Point ${p.badge}, ${POSITION_LABELS[p.position]}`}
                className={`absolute top-1 -translate-x-1/2 w-[156px] flex items-center gap-2 rounded-[10px] px-2 py-1.5 text-left shadow-sm transition-colors ${
                  isActive
                    ? "border-2 border-[#1d5fd6] bg-[#eef4ff]"
                    : "border border-[#d5d9e0] bg-white hover:bg-slate-50"
                }`}
                style={{ left: `${(p.lx / 1100) * 100}%` }}
              >
                <span
                  className="flex-none w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center"
                  style={{ background: colorOf(p.position) }}
                >
                  {p.badge}
                </span>
                <span className="flex flex-col min-w-0">
                  <span className="text-[13px] font-semibold leading-tight whitespace-nowrap">
                    {POSITION_LABELS[p.position]}
                  </span>
                  <span
                    className="text-xs leading-tight whitespace-nowrap"
                    style={{ color: isLoaded ? "#166534" : "#4a5160" }}
                  >
                    {isLoaded && cfg
                      ? `Axial ${cfg.axialAxis.toUpperCase()} · ${cfg.angle}°`
                      : "ยังไม่มีข้อมูล"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        <LegendDot color={POINT_COLORS.empty} label="ยังไม่มีข้อมูล" />
        <LegendDot color={POINT_COLORS.active} label="กำลังเลือก" />
        <LegendDot color={POINT_COLORS.loaded} label="ดึงข้อมูลแล้ว" />
        <span>คลิกจุดวัดเพื่อตั้งค่า Sensor และดึงข้อมูล</span>
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-3 h-3 rounded-[3px]" style={{ background: color }} />
      {label}
    </span>
  );
}

/**
 * Suction end view of the pump (same red casting as the side view), centred on
 * (955, 230). Used by the placement dialog to show where the sensor sits around the shaft.
 */
export function PumpEndView({ body, steel }: { body: string; steel: string }) {
  const bolts: [number, number][] = [
    [988.3, 216.2], [968.8, 196.7], [941.2, 196.7], [921.7, 216.2],
    [921.7, 243.8], [941.2, 263.3], [968.8, 263.3], [988.3, 243.8],
  ];
  return (
    <g>
      <rect x={845} y={330} width={220} height={10} fill={BASE} stroke={BASE_DARK} strokeWidth={1.5} />
      <rect x={855} y={340} width={200} height={14} fill={BASE_DARK} />
      <rect x={845} y={354} width={220} height={6} fill={BASE} stroke={BASE_DARK} strokeWidth={1.5} />
      <path d="M907 296 L896 330 H1014 L1003 296 Z" fill={PUMP_DARK} stroke={PUMP_LINE} strokeWidth={1.5} />
      <path
        d="M935 142 C975 130 1032 150 1045 202 C1058 256 1028 306 983 318 C938 330 884 310 867 266 C851 226 862 178 885 146 Z"
        fill={body}
        stroke={PUMP_LINE}
        strokeWidth={2}
      />
      <path d="M1002 160 C1040 190 1042 262 1004 296" fill="none" stroke={PUMP_LINE} strokeWidth={1.2} opacity={0.4} />
      <path d="M992 164 A72 72 0 0 1 1022 194" fill="none" stroke="#ffd2c8" strokeWidth={2} />
      <polygon points="1027,202 1016,194 1026,190" fill="#ffd2c8" />
      <rect x={885} y={102} width={50} height={46} fill={body} stroke={PUMP_LINE} strokeWidth={2} />
      <rect x={875} y={92} width={70} height={11} rx={2} fill={PUMP_MID} stroke={PUMP_LINE} strokeWidth={2} />
      <circle cx={955} cy={230} r={46} fill={PUMP_MID} stroke={PUMP_LINE} strokeWidth={2} />
      <g fill={steel} stroke={STEEL_LINE} strokeWidth={0.8}>
        {bolts.map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={4.5} />
        ))}
      </g>
      <circle cx={955} cy={230} r={24} fill="#2b0f0a" stroke={PUMP_LINE} strokeWidth={1.5} />
      <circle cx={955} cy={230} r={9} fill={steel} stroke={STEEL_LINE} strokeWidth={1} />
      <line x1={850} y1={230} x2={1062} y2={230} stroke={CENTRE} strokeWidth={1} strokeDasharray="18 4 3 4" opacity={0.45} />
      <line x1={955} y1={150} x2={955} y2={322} stroke={CENTRE} strokeWidth={1} strokeDasharray="18 4 3 4" opacity={0.45} />
      <line x1={910} y1={80} x2={910} y2={142} stroke={CENTRE} strokeWidth={1} strokeDasharray="10 3 2 3" opacity={0.45} />
    </g>
  );
}
