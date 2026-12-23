import base64
import re
from collections import defaultdict
from io import BytesIO

# Figure() directly, not pyplot: pyplot keeps global state, which two PDFs
# rendered at the same time (gunicorn threads) would share.
from matplotlib.figure import Figure
import numpy as np

from engineer.report_pdf_v2 import render_report_pdf




def _eff_sort_key(label):
    """'73% L' / '73% R' / '78%' -> 73.0 for grouping/ordering contour labels."""
    match = re.search(r"[\d.]+", str(label))
    return float(match.group()) if match else 0.0


def render_curve_chart(curve_result):
    """Build the Head-vs-Flow performance chart as a base64 PNG data URI, from
    the same curve_cal() output the Factory Curve Analyze page plots on screen:
    the selected/design impeller curve, the smallest & largest available diameter
    curves for this model, the recommended 80-110% BEP band shaded between them,
    and the efficiency contour lines PEC already provides across the family —
    matching a vendor family-curve datasheet (e.g. EXCFLOW) layout.
    Returns None if there's nothing plottable (e.g. curve_cal() itself errored)."""
    if not curve_result or curve_result.get("error"):
        return None

    curve_points = curve_result.get("desire_imp_curve_data") or []
    if not curve_points:
        return None

    fig = Figure(figsize=(7.2, 3.6), dpi=150)
    ax = fig.subplots()

    curve_points = sorted(curve_points, key=lambda p: p["flow"])
    design_dia = curve_points[0].get("imp_dia")
    selected_tag = "Estimated" if curve_result.get("impeller_dia_estimated") else "Selected"
    design_label = f"⌀{design_dia}mm ({selected_tag})" if design_dia else "Selected diameter"
    ax.plot(
        [p["flow"] for p in curve_points],
        [p["head"] for p in curve_points],
        color="#2b3a55", linewidth=1.8, label=design_label, zorder=4,
    )

    min_dia = curve_result.get("min_imp_dia")
    max_dia = curve_result.get("max_imp_dia")
    min_curve = sorted(curve_result.get("min_imp_curve_data") or [], key=lambda p: p["flow"])
    max_curve = sorted(curve_result.get("max_imp_curve_data") or [], key=lambda p: p["flow"])

    # Only draw the family-envelope curves when they differ from the selected one —
    # a pump with a single available diameter would otherwise triple-plot the same line.
    if min_curve and min_dia != design_dia:
        ax.plot(
            [p["flow"] for p in min_curve], [p["head"] for p in min_curve],
            color="#8a8f9c", linewidth=1.1, linestyle="--", label=f"⌀{min_dia}mm (Min)", zorder=2,
        )
    if max_curve and max_dia != design_dia:
        ax.plot(
            [p["flow"] for p in max_curve], [p["head"] for p in max_curve],
            color="#8a8f9c", linewidth=1.1, linestyle="--", label=f"⌀{max_dia}mm (Max)", zorder=2,
        )

    # Recommended operating range (80-110% of the selected diameter's BEP flow),
    # shaded between the smallest- and largest-diameter curves.
    rec = curve_result.get("recommended_range") or {}
    if min_curve and max_curve and rec.get("flow_min") is not None:
        min_f = np.array([p["flow"] for p in min_curve]); min_h = np.array([p["head"] for p in min_curve])
        max_f = np.array([p["flow"] for p in max_curve]); max_h = np.array([p["head"] for p in max_curve])
        lo = max(rec["flow_min"], min_f[0], max_f[0])
        hi = min(rec["flow_max"], min_f[-1], max_f[-1])
        if hi > lo:
            grid = np.linspace(lo, hi, 60)
            lower_env = np.interp(grid, min_f, min_h)
            upper_env = np.interp(grid, max_f, max_h)
            ax.fill_between(
                grid, lower_env, upper_env, color="#2e9e4f", alpha=0.18,
                label="Recommended range (80–110% BEP)", zorder=1, linewidth=0,
            )

    # Efficiency contour lines — PEC already tags each curve point with its own
    # efficiency-band label (e.g. "78%", "73% L"/"73% R" for the two branches on
    # either side of that band's peak), so this is just grouping and plotting
    # what curve_cal() already returned, not a reconstruction.
    eff_groups = defaultdict(list)
    for p in curve_result.get("efficiency_curve_data") or []:
        eff_groups[p["eff"]].append(p)
    for label in sorted(eff_groups, key=_eff_sort_key):
        pts = eff_groups[label]
        # seq is PEC's own digitization order along the contour — these points
        # loop across the diameter family rather than moving monotonically in
        # flow, so sorting by flow instead would zigzag the line back and forth.
        if all(p.get("seq") is not None for p in pts):
            pts = sorted(pts, key=lambda p: p["seq"])
        else:
            pts = sorted(pts, key=lambda p: p["flow"])
        if len(pts) < 2:
            continue
        ax.plot(
            [p["flow"] for p in pts], [p["head"] for p in pts],
            color="#c23bb0", linewidth=0.7, alpha=0.7, zorder=2,
        )
        last = pts[-1]
        ax.annotate(
            str(label).strip(), (last["flow"], last["head"]),
            textcoords="offset points", xytext=(3, 0), fontsize=6, color="#c23bb0",
            va="center", zorder=2,
        )

    def mark(point, label, color):
        if not point:
            return
        ax.scatter([point["point_flow"]], [point["point_head"]], color=color, zorder=5, s=28)
        ax.annotate(
            label, (point["point_flow"], point["point_head"]),
            textcoords="offset points", xytext=(5, 5), fontsize=7, color=color, zorder=5,
        )

    mark(curve_result.get("bep_point"), "BEP", "#1e7a1e")
    mark(curve_result.get("min_flow_point"), "Min Flow", "#b3261e")
    mark(curve_result.get("max_flow_point"), "Max Flow", "#b3261e")
    mark(curve_result.get("operation_point"), "Operation", "#c77f00")

    units = curve_result.get("units") or {}
    ax.set_xlabel(f"Flow ({units.get('unit_flow', '')})", fontsize=8)
    ax.set_ylabel(f"Head ({units.get('unit_head', '')})", fontsize=8)
    ax.tick_params(labelsize=7)
    ax.grid(True, linewidth=0.4, alpha=0.6)
    ax.set_ylim(bottom=0)
    ax.legend(fontsize=6.5, loc="best", framealpha=0.9)
    fig.tight_layout()

    buffer = BytesIO()
    fig.savefig(buffer, format="png")
    buffer.seek(0)
    encoded = base64.b64encode(buffer.read()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


# Visual checklist items, keyed by pump_type.
_GENERAL_CHECKLIST_BASE = [
    ("axial_hand", "Check Axial Hand"),
    ("electricity", "Check Electricity"),
    ("service", "Check Service"),
    ("leakage", "Check Leakage"),
]

_GENERAL_CHECKLIST_BY_TYPE = {
    "Agitator": [
        ("bolt", "Check Bolt"),
        ("corrosion", "Check Corrosion"),
        ("oil_grease", "Check Oil and Grease"),
        ("painting", "Check Painting"),
        ("cleanness", "Check Cleanness"),
        ("chemical_clogging", "Check Chemical Clogging"),
        ("mechanical", "Check Mechanical"),
        ("coupling", "Check Coupling"),
        ("seal", "Check Seal"),
        ("impeller_stutter", "Check Impeller Stutter"),
    ],
    "Centrifugal": [
        ("bolt", "Check Bolt"),
        ("corrosion", "Check Corrosion"),
        ("oil_grease", "Check Oil and Grease"),
        ("painting", "Check Painting"),
        ("cleanness", "Check Cleanness"),
        ("mechanical", "Check Mechanical"),
        ("coupling", "Check Coupling"),
        ("gap", "Check Gap"),
        ("seal", "Check Seal"),
        ("alignment", "Check Alignment"),
        ("rotate_hand", "Check Rotate Hand"),
    ],
    "Metering Hydraulic": [
        ("bolt", "Check Bolt"),
        ("corrosion", "Check Corrosion"),
        ("painting", "Check Painting"),
        ("cleanness", "Check Cleanness"),
        ("chemical_clogging", "Check Chemical Clogging"),
        ("suction_valve", "Check Suction Valve"),
        ("discharge_valve", "Check Discharge Valve"),
        ("hydraulic_air", "Check Hydraulic Air"),
        ("seal", "Check Seal"),
    ],
    "Submersible": [
        ("electrical", "Check Electrical"),
        ("corrosion", "Check Corrosion"),
        ("cleanness", "Check Cleanness"),
        ("mechanical", "Check Mechanical"),
    ],
    "Vacuum": [
        ("bolt", "Check Bolt"),
        ("corrosion", "Check Corrosion"),
        ("oil_grease", "Check Oil and Grease"),
        ("painting", "Check Painting"),
        ("cleanness", "Check Cleanness"),
        ("air_filter_condense", "Check Air Filter Condense"),
        ("mechanical", "Check Mechanical"),
        ("coupling", "Check Coupling"),
        ("gap", "Check Gap"),
        ("seal", "Check Seal"),
        ("rotate_hand", "Check Rotate Hand"),
        ("other_leakage", "Check Other Leakage"),
        ("non_re_valve", "Check Non Return Valve"),
    ],
}
# "Gear" and "Have" share the Centrifugal checklist.
_GENERAL_CHECKLIST_BY_TYPE["Gear"] = _GENERAL_CHECKLIST_BY_TYPE["Centrifugal"]
_GENERAL_CHECKLIST_BY_TYPE["Have"] = _GENERAL_CHECKLIST_BY_TYPE["Centrifugal"]
_GENERAL_CHECKLIST_BY_TYPE["Metering Mechanical"] = _GENERAL_CHECKLIST_BY_TYPE["Metering Hydraulic"]

_RUNNING_CHECKLIST_BASE = [
    ("oil_grease_run", "Check Oil and Grease"),
    ("mechanical_run", "Check Mechanical"),
    ("corrosion_run", "Check Corrosion"),
    ("suction_valve_run", "Check Suction Valve"),
    ("discharge_valve_run", "Check Discharge Valve"),
    ("painting_run", "Check Painting"),
    ("electric_connectivity_run", "Check Electric Connectivity"),
    ("service_piping_run", "Check Service Piping"),
    ("bolt_nut_run", "Check Bolt and Nut"),
    ("barrier_fluid_run_pres", "Check Barrier Fluid Pressure"),
]

_RUNNING_CHECKLIST_EXTRA_BY_TYPE = {
    "Agitator": [("noise_run", "Check Noise"), ("leakage_run", "Check Leakage")],
    "Centrifugal": [("noise_run", "Check Noise"), ("leakage_run", "Check Leakage"), ("cavitation_run", "Check Cavitation")],
    "Metering Hydraulic": [("noise_run", "Check Noise"), ("leakage_run", "Check Leakage"), ("cavitation_run", "Check Cavitation")],
    "Vacuum": [("noise_run", "Check Noise"), ("leakage_run", "Check Leakage"), ("cavitation_run", "Check Cavitation")],
}
_RUNNING_CHECKLIST_EXTRA_BY_TYPE["Gear"] = _RUNNING_CHECKLIST_EXTRA_BY_TYPE["Centrifugal"]
_RUNNING_CHECKLIST_EXTRA_BY_TYPE["Have"] = _RUNNING_CHECKLIST_EXTRA_BY_TYPE["Centrifugal"]
_RUNNING_CHECKLIST_EXTRA_BY_TYPE["Metering Mechanical"] = _RUNNING_CHECKLIST_EXTRA_BY_TYPE["Metering Hydraulic"]
# Submersible has no extra running-check items in the original mapper.



class PDFReportBuilder:
    """Renders the pump inspection report PDF (layout v2, see report_pdf_v2.py)."""

    def __init__(self, pump_data, report_check_data, data_cal_dict, data_vibe_dict, data_visual_dict, data_result_dict, curve_result=None):
        self.pump_data = pump_data or {}
        self.report_check_data = report_check_data or {}
        self.data_cal_dict = data_cal_dict or {}
        self.data_vibe_dict = data_vibe_dict or {}
        self.data_visual_dict = data_visual_dict or {}
        self.data_result_dict = data_result_dict or {}
        self.curve_result = curve_result

    def _checklist_keys(self):
        """(stand-still keys, running keys) shown for this pump type."""
        pump_type = self.pump_data.get("pump_type_name", "")
        general = _GENERAL_CHECKLIST_BASE + _GENERAL_CHECKLIST_BY_TYPE.get(pump_type, [])
        running = _RUNNING_CHECKLIST_BASE + _RUNNING_CHECKLIST_EXTRA_BY_TYPE.get(pump_type, [])
        return [k for k, _ in general], [k for k, _ in running]

    def render_pdf(self) -> bytes:
        return render_report_pdf(
            pump=self.pump_data,
            report_check=self.report_check_data,
            cal=self.data_cal_dict,
            vibe=self.data_vibe_dict,
            visual=self.data_visual_dict,
            result=self.data_result_dict,
            checklists=self._checklist_keys(),
            curve_chart=render_curve_chart(self.curve_result),
        )
