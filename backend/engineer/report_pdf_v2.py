"""Pump inspection report — PDF layout v2 (Thai, formal A4).

Builds the report as one HTML string for WeasyPrint. The page header (logo,
company, report-control box with page x / y) and footer repeat on every page
via CSS running elements, so content flows onto extra pages instead of being
clipped when a text field is long.

Sections (numbered in order, an empty optional section is left out):
  page 1  report & equipment information · summary of findings · recommendations
  page 2  hydraulic performance + pump curve · electrical · process conditions
  page 3  vibration diagram (A–D) · ISO 10816-7 criteria · raw vibration data
  page 4  visual inspection · performance evaluation
  page 5  additional suggestions · vibration suggestions · approval

This module has no Django imports, so it can be rendered and checked on its own.
"""
import base64
import html
import json
import os
import re
from datetime import date, datetime

_ASSETS = os.path.join(os.path.dirname(__file__), "report_assets")


def _asset_uri(name, mime):
    try:
        with open(os.path.join(_ASSETS, name), "rb") as f:
            return f"data:{mime};base64," + base64.b64encode(f.read()).decode("ascii")
    except OSError:
        return None


def _asset_text(name):
    try:
        with open(os.path.join(_ASSETS, name), encoding="utf-8") as f:
            return f.read()
    except OSError:
        return ""


_LOGO = _asset_uri("logo.jpeg", "image/jpeg")
_PUMP_TRAIN_SVG = _asset_text("pump_train.svg")

E = lambda v: html.escape("" if v is None else str(v))  # noqa: E731

# ------------------------------------------------------------------ style
INK, MUTED, RULE, HEAD, NAVY = "#111827", "#4b5563", "#9ca3af", "#eef1f5", "#1f3a5f"
ST = {
    "ok": ("ปกติ", "#166534", "#f0fdf4"),
    "warn": ("เฝ้าระวัง", "#92400e", "#fffbeb"),
    "bad": ("ต้องแก้ไข", "#991b1b", "#fef2f2"),
    "na": ("ไม่ได้ประเมิน", "#4b5563", "#f9fafb"),
}
RANK = {"na": -1, "ok": 0, "warn": 1, "bad": 2}
FONT = "'Noto Sans','Noto Sans Thai',Sarabun,Loma,Arial,sans-serif"
TD = f"border:0.75px solid {RULE};padding:4.5px 7px;vertical-align:top"
TH = f"border:0.75px solid {RULE};padding:4.5px 7px;background:{HEAD};font-weight:700;text-align:left;font-size:9.5px"

ISSUER_NAME = "PLANT EQUIPMENT CO., LTD."
ISSUER_ADDRESS = "1312/1-2 Soi Anamai Ngamcharoen 25, Ta Kham, Bangkhuntien, Bangkok 10150, Thailand"
ISSUER_CONTACT = "Tel. +66 2 490 4900 · Fax +66 2 490 4909 · www.plantequipment.co.th"
FORM_NO = "FM-ENG-01 Rev.0"

# Recommendation priorities typed in Report Edit → tint of the priority cell.
PRIORITY_TINT = {"ทันที": "bad", "รอบซ่อมบำรุงถัดไป": "warn", "ติดตามผล": "ok"}


# ------------------------------------------------------------------ value helpers
def _blank(v):
    return v is None or (isinstance(v, str) and not v.strip())


def _num(v):
    if _blank(v):
        return None
    try:
        return float(str(v).replace(",", "").strip())
    except (TypeError, ValueError):
        return None


def _fmt(v, d=2):
    """Number with d decimals (thousands separated); text passes through; blank → '–'."""
    n = _num(v)
    if n is not None:
        return f"{n:,.{d}f}"
    return E(v) if not _blank(v) else "–"


def _unit(u):
    """Display form of a stored unit: m3/h → m³/h, C → °C."""
    if _blank(u):
        return ""
    u = str(u).strip()
    if u in ("C", "c", "degC"):
        return "°C"
    return u.replace("m3", "m³").replace("m2", "m²").replace("s2", "s²")


def _unit_key(u):
    return re.sub(r"\s+", "", str(u or "")).lower().replace("³", "3").replace("°", "")


def _date(v):
    if _blank(v):
        return ""
    if isinstance(v, (datetime, date)):
        return v.strftime("%d/%m/%Y")
    s = str(v)
    for fmt in ("%Y-%m-%dT%H:%M:%S.%fZ", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%Y/%m/%d %H:%M:%S"):
        try:
            return datetime.strptime(s[:26], fmt).strftime("%d/%m/%Y")
        except ValueError:
            continue
    return s


def _verdict(text):
    """Status of an auto-computed check from its Suggest text (fixed Thai prefixes
    written by check_condition.py)."""
    t = (text or "").strip()
    if not t:
        return "na"
    if t.startswith("คำเตือน") or t.lower().startswith(("warning", "caution")):
        return "bad"
    if t.startswith("อยู่ในเกณฑ์ปกติ"):
        return "ok"
    # Fallback for older reports whose texts are in English (same rules as the v1 PDF).
    low = t.lower()
    if any(m in low for m in ("over normal range", "more than", "error", "flow lower than 30", "flow over than 110")):
        return "bad"
    if any(m in low for m in ("within normal", "with in normal", "witin normal", "witnin", "normal length")):
        return "ok"
    return "na"


def _check_status(result, suggest):
    """Suggest carries the verdict; older reports put it in the Result text only."""
    t = _verdict(suggest)
    return t if t != "na" else _verdict(result)


# ------------------------------------------------------------------ html helpers
def _st(t):
    lab, fg, _ = ST[t]
    return f'<span style="color:{fg};font-weight:700;font-size:10px">{E(lab)}</span>'


def _tint(t):
    return f"background:{ST[t][2]};"


def _u(x):
    return f'<span style="text-transform:none;letter-spacing:0">{x}</span>'


def _muted(x, fs=8.5):
    return f'<div style="color:{MUTED};font-size:{fs}px;margin-top:3px">{x}</div>'


def _dash(v):
    return E(v) if not _blank(v) else "–"


def _table(head, rows, widths, align=None, fs=10, tints=None, cls=""):
    align = align or ["left"] * len(widths)
    cg = "<colgroup>" + "".join(f'<col style="width:{w}">' for w in widths) + "</colgroup>"
    th = ("<tr>" + "".join(f'<th style="{TH};text-align:{align[i]}">{h}</th>' for i, h in enumerate(head)) + "</tr>") if head else ""
    body = ""
    for r_i, r in enumerate(rows):
        body += "<tr>" + "".join(
            f'<td style="{TD};text-align:{align[i]};{(tints[r_i].get(i, "") if tints else "")}">{c}</td>'
            for i, c in enumerate(r)) + "</tr>"
    return (f'<table class="{cls}" style="width:100%;border-collapse:collapse;table-layout:fixed;font-size:{fs}px;color:{INK}">'
            f"{cg}<thead>{th}</thead><tbody>{body}</tbody></table>")


def _info(pairs):
    """4-column label/value grid."""
    rows = []
    for i in range(0, len(pairs), 2):
        a = pairs[i]
        b = pairs[i + 1] if i + 1 < len(pairs) else ("", "")
        rows.append([f'<span style="color:{MUTED}">{E(a[0])}</span>', a[1], f'<span style="color:{MUTED}">{E(b[0])}</span>', b[1]])
    tints = [{0: f"background:{HEAD};", 2: f"background:{HEAD};"} for _ in rows]
    return _table(None, rows, ["19%", "31%", "19%", "31%"], tints=tints)


def _sub(title, note):
    return (f'<div style="font-size:10px;font-weight:700;color:{NAVY};margin:2px 0 4px">{title} '
            f'<span style="font-weight:400;color:{MUTED};font-size:8.5px">{note}</span></div>')


# ------------------------------------------------------------------ ISO 10816-7
# ISO 10816-7 (rotodynamic pumps), Category 1 — pumps with high reliability /
# availability requirements. Zone boundaries A/B, B/C, C/D in mm/s RMS, by the
# driver's rated power. The same table K-Monitoring shows customers.
ISO_GROUPS = {
    "≤ 200 kW": (2.5, 4.0, 6.5),
    "> 200 kW": (3.5, 5.0, 7.6),
}
ISO_NAME = "ISO 10816-7 Category 1"
ZONE_STATUS = {"A": "ok", "B": "ok", "C": "warn", "D": "bad"}


def _motor_kw(pump):
    kw = _num(pump.get("motor_rated"))
    if kw is not None:
        unit = _unit_key(pump.get("motor_rated_unit"))
        return kw * 0.7457 if unit in ("hp", "hp.") else kw
    for key in ("motor_model", "motor_code_name"):
        m = re.search(r"([\d.]+)\s*kW", str(pump.get(key) or ""), re.I)
        if m:
            return float(m.group(1))
    return None


def _iso_class(pump):
    """Power group of the pump train (by motor kW; unknown counts as ≤ 200 kW)."""
    kw = _motor_kw(pump)
    return ("> 200 kW" if kw is not None and kw > 200 else "≤ 200 kW"), kw


# Measurement points on the pump-train drawing, left to right: label, equipment,
# side, display name, x of the point in the 1100-wide SVG.
POINTS = [
    ("A", "motor", "nde", "Motor NDE", 195),
    ("B", "motor", "de", "Motor DE", 420),
    ("C", "pump", "de", "Pump DE", 645),
    ("D", "pump", "nde", "Pump NDE", 870),
]
AXES = (("H", "h"), ("V", "v"), ("A", "a"))
# Measured-time fields are stored per sensor plane: x = H, y = A, z = V.
TIME_FIELD = {"h": "x", "a": "y", "v": "z"}

# ------------------------------------------------------------------ visual checklist labels
VISUAL_LABELS = {
    "axial_hand": "หมุน Axial ด้วยมือ (Axial hand)", "electricity": "ระบบไฟฟ้า (Electricity)",
    "service": "การบริการ (Service)", "leakage": "การรั่วซึม (Leakage)", "bolt": "สลักเกลียว (Bolt)",
    "corrosion": "การกัดกร่อน (Corrosion)", "oil_grease": "น้ำมันและจาระบี", "painting": "สี (Painting)",
    "cleanness": "ความสะอาด", "chemical_clogging": "สารเคมีอุดตัน", "mechanical": "ระบบกลไก (Mechanical)",
    "coupling": "คัปปลิง (Coupling)", "gap": "ระยะห่าง (Gap)", "seal": "ซีล (Seal)", "alignment": "Alignment",
    "rotate_hand": "หมุนด้วยมือ (Rotate by hand)", "impeller_stutter": "ใบพัดสะดุด (Impeller stutter)",
    "suction_valve": "วาล์วด้านดูด", "discharge_valve": "วาล์วด้านส่ง", "hydraulic_air": "อากาศในระบบไฮดรอลิก",
    "electrical": "ระบบไฟฟ้า (Electrical)", "air_filter_condense": "ไส้กรองอากาศ / น้ำกลั่นตัว",
    "other_leakage": "การรั่วซึมอื่น ๆ", "non_re_valve": "Non-return valve",
    "oil_grease_run": "น้ำมันและจาระบี", "mechanical_run": "ระบบกลไก (Mechanical)",
    "corrosion_run": "การกัดกร่อน (Corrosion)", "suction_valve_run": "วาล์วด้านดูด",
    "discharge_valve_run": "วาล์วด้านส่ง", "painting_run": "สี (Painting)",
    "electric_connectivity_run": "การต่อสายไฟฟ้า", "service_piping_run": "ท่อบริการ (Service piping)",
    "bolt_nut_run": "สลักเกลียวและนัต", "barrier_fluid_run_pres": "ความดัน Barrier fluid",
    "noise_run": "เสียง (Noise)", "leakage_run": "การรั่วซึม (Leakage)", "cavitation_run": "Cavitation",
}


# ------------------------------------------------------------------ builder
class ReportV2:
    """data: dicts from model_to_dict(); checklists: (stand-still keys, running keys)
    for this pump type; curve_chart: PNG data URI or None."""

    def __init__(self, pump, report_check, cal, vibe, visual, result, checklists, curve_chart=None):
        self.P = pump or {}
        self.RC = report_check or {}
        self.CAL = cal or {}
        self.VIB = vibe or {}
        self.VIS = visual or {}
        self.RES = result or {}
        self.gen_keys, self.run_keys = checklists
        self.curve_chart = curve_chart
        self.n = 0
        self.iso, self.kw = _iso_class(self.P)
        self.limits = ISO_GROUPS[self.iso]

    # -------------------------------------------------------- common
    def sec(self, title, inner, en=None, note=None, mt=14, cls=""):
        self.n += 1
        return self._sec(str(self.n), title, inner, en, note, mt, cls)

    @staticmethod
    def _sec(num, title, inner, en=None, note=None, mt=14, cls=""):
        if en:
            note = en + (" · " + note if note else "")
        n = (f'<span style="color:{MUTED};font-weight:400;font-size:9.5px;margin-left:8px">{E(note)}</span>' if note else "")
        num = f"{num}&nbsp;&nbsp;" if num else ""
        return (f'<section class="{cls}" style="margin-top:{mt}px"><h2 style="margin:0 0 6px;font-size:12px;font-weight:700;color:{NAVY};'
                f'letter-spacing:.05em;padding-bottom:3px;border-bottom:1.5px solid {NAVY}">{num}{E(title)}{n}</h2>{inner}</section>')

    def zone(self, v):
        a, b, c = self.limits
        if v is None:
            return None, "na"
        z = "A" if v <= a else "B" if v <= b else "C" if v <= c else "D"
        return z, ZONE_STATUS[z]

    def vel(self, eq, sd, ax):
        return _num(self.VIB.get(f"v_{eq}_{sd}_{ax}"))

    def point_worst(self, eq, sd):
        return max((self.zone(self.vel(eq, sd, ax))[1] for _, ax in AXES), key=RANK.get)

    def report_no(self):
        return self.RC.get("doc_number_engineer") or ""

    def inspected_on(self):
        return _date(self.RC.get("created_at")) or _date(self.RC.get("updated_at"))

    # -------------------------------------------------------- header / footer (running)
    def header(self):
        rev = self.RC.get("revision", 0)
        ctrl = _table(None, [
            [f'<span style="color:{MUTED}">เลขที่รายงาน</span>', f"<b>{E(self.report_no()) or '–'}</b>"],
            [f'<span style="color:{MUTED}">ฉบับแก้ไข</span>', E(rev)],
            [f'<span style="color:{MUTED}">วันที่</span>', datetime.now().strftime("%d/%m/%Y")],
            [f'<span style="color:{MUTED}">หน้า</span>', '<span class="pageno"></span>'],
        ], ["42%", "58%"], fs=8.5, tints=[{0: f"background:{HEAD};"}] * 4)
        logo = f'<td style="width:62px;vertical-align:middle;padding:0 14px 0 0"><img src="{_LOGO}" alt="" style="height:44px"></td>' if _LOGO else ""
        return (f'<div id="hdr"><table style="width:100%;border-collapse:collapse;border-bottom:2.5px double {NAVY}"><tr>{logo}'
                f'<td style="vertical-align:middle;padding:0 0 8px 0"><div style="font-weight:800;font-size:13px;color:{NAVY};letter-spacing:.02em">{ISSUER_NAME}</div>'
                f'<div style="font-size:8px;color:{MUTED};line-height:1.45">{ISSUER_ADDRESS}<br>{ISSUER_CONTACT}</div>'
                f'<div style="margin-top:5px;font-weight:800;font-size:15px;color:{INK}">รายงานการตรวจสอบปั๊ม '
                f'<span style="font-size:10px;font-weight:600;color:{MUTED};letter-spacing:.08em">PUMP INSPECTION REPORT</span></div></td>'
                f'<td style="width:190px;vertical-align:top;padding:0 0 8px 16px">{ctrl}</td></tr></table></div>')

    def footer(self):
        return (f'<div id="ftr" style="display:flex;justify-content:space-between;font-size:7.5px;color:{MUTED};'
                f'border-top:0.75px solid {RULE};padding-top:5px"><span>{FORM_NO} · รายงานการตรวจสอบปั๊ม · Tag {E(self.P.get("tag_no"))}</span>'
                f'<span>รายงานนี้จัดทำสำหรับลูกค้าที่ระบุข้างต้น ห้ามคัดลอกเพียงบางส่วนโดยไม่ได้รับอนุญาต</span></div>')

    # -------------------------------------------------------- page 1
    def info_section(self):
        P = self.P

        def j(*parts, sep=" "):
            return sep.join(str(p).strip() for p in parts if not _blank(p))

        def with_unit(v, u):
            return f"{E(v)} {_unit(u)}".strip() if not _blank(v) else ""

        pump = j(P.get("pump_brand"), P.get("pump_model"))
        if not _blank(P.get("design_impeller_dia")):
            pump = j(pump, f'ใบพัด Ø{P.get("design_impeller_dia")} mm')
        motor = j(P.get("motor_brand"), P.get("motor_model"))
        if self.kw is not None and "kw" not in motor.lower():
            motor = j(motor, f"{self.kw:g} kW", sep=", ")
        media = j(P.get("media_name"), with_unit(P.get("media_density"), P.get("media_density_unit") or "kg/m³"), sep=", ")
        inspector = j(self.RC.get("inspector_name"), f'({self.RES.get("inspector_position")})' if not _blank(self.RES.get("inspector_position")) else "")
        flows = " / ".join(_fmt(P.get(k), 1) for k in ("min_flow", "max_flow")) + f' {_unit(P.get("min_flow_unit") or "m3/h")}'
        bep = (f'{_fmt(P.get("bep_flow"), 1)} {_unit(P.get("bep_flow_unit") or "m3/h")} ที่ {_fmt(P.get("bep_head"), 1)} {_unit(P.get("bep_head_unit") or "m")}'
               if not _blank(P.get("bep_flow")) else "")

        core = [
            ("ลูกค้า", E(P.get("company_name_en")) or "–"), ("เลขที่ PO ลูกค้า", _dash(self.RC.get("doc_customer"))),
            ("สถานที่ติดตั้ง", _dash(P.get("location"))), ("วันที่ตรวจสอบ", self.inspected_on() or "–"),
            ("Tag no.", f"<b>{_dash(P.get('tag_no'))}</b>"), ("Serial no.", _dash(P.get("serial_no"))),
            ("ปั๊ม", _dash(pump)), ("ความเร็วรอบ", _dash(with_unit(P.get("pump_speed"), P.get("pump_speed_unit") or "rpm"))),
            ("มอเตอร์", _dash(motor)), ("ของเหลว", _dash(media)),
            ("ผู้ตรวจสอบ", _dash(inspector)), ("ตรวจครั้งถัดไป", _dash(self.RES.get("next_inspection"))),
        ]
        # Equipment details — only the ones that have data.
        optional = [
            ("แบบปั๊ม", E(P.get("pump_design"))), ("มาตรฐาน", E(j(P.get("pump_standard"), P.get("pump_standard_no")))),
            ("ชนิดปั๊ม", E(P.get("pump_type_name"))), ("จำนวน Stage", E(P.get("pump_stage"))),
            ("วัสดุ Casing / ใบพัด", E(j(P.get("casing_mat"), P.get("impeller_mat"), sep=" / "))), ("หน้าแปลน", E(P.get("pump_flange_con_std"))),
            ("Mechanical seal", E(j(P.get("shaft_seal_brand"), P.get("shaft_seal_model"), P.get("shaft_seal_design"), sep=", "))),
            ("วัสดุซีล", E(P.get("shaft_seal_material"))),
            ("Bearings DE / NDE", E(j(P.get("bearing_de_one"), P.get("bearing_nde_one"), sep=" / "))),
            ("เปลี่ยน Bearing ล่าสุด", _date(P.get("bearing_last_chg_dt"))),
            ("BEP", bep), ("Flow ต่ำสุด / สูงสุด", flows if not (_blank(P.get("min_flow")) and _blank(P.get("max_flow"))) else ""),
            ("ท่อด้านดูด", f'ID {_fmt(P.get("suction_pipe_id"), 1)} mm' if not _blank(P.get("suction_pipe_id")) else ""),
            ("ท่อด้านส่ง", f'ID {_fmt(P.get("discharge_pipe_id"), 1)} mm' if not _blank(P.get("discharge_pipe_id")) else ""),
            ("แท่นฐาน", E(P.get("base_plate"))),
            ("Shut-off head", with_unit(P.get("shut_off_head"), P.get("shut_off_head_unit") or "m")),
        ]
        pairs = core + [(k, v) for k, v in optional if v and v.strip() and v.strip() != "–"]
        return self.sec("ข้อมูลรายงาน", _info(pairs), en="Report information")

    def checks(self):
        """The 8 rows of the summary table: (name, criterion, measured, status)."""
        R = self.RES
        out = []

        def auto(name, crit, key):
            res, sug = R.get(f"{key}_result"), R.get(f"{key}_suggest")
            out.append((name, crit, _dash(res), _check_status(res, sug)))

        auto("ช่วง Flow ใช้งาน", "30–110 % ของ Flow ที่ BEP", "range_30_110")
        auto("ความต่างจาก Factory curve", "Head และ Flow ต่างไม่เกิน ±5 %", "pump_standard")
        auto("ระยะเผื่อ NPSH", "NPSHa ≥ NPSHr + 0.5 m", "npshr_npsha")
        auto("Shaft power", "ISO 9906: ไม่เกินกำลังตาม Curve + 5 %", "power")

        lim = self.limits[1]
        worst_v, where = None, None
        for _, eq, sd, name, _ in POINTS:
            for axl, ax in AXES:
                v = self.vel(eq, sd, ax)
                if v is not None and (worst_v is None or v > worst_v):
                    worst_v, where = v, f"{name} แนว {axl}"
        if worst_v is None:
            out.append(("การสั่นสะเทือน", f"{ISO_NAME} ({self.iso}) ไม่เกิน {lim} mm/s", "–", "na"))
        else:
            z, t = self.zone(worst_v)
            out.append(("การสั่นสะเทือน", f"{ISO_NAME} ({self.iso}) ไม่เกิน {lim} mm/s",
                        f"สูงสุด {worst_v:.2f} mm/s ที่ {E(where)} (Zone {z})", t))

        auto("อุณหภูมิ Bearing housing", "ไม่เกิน 70 °C", "bearing_temp")
        auto("อุณหภูมิของเหลว", "ไม่เกินค่าสูงสุดของปั๊ม", "fluid_temp")

        items = [self.VIS.get(f"{k}_check") for k in self.gen_keys + self.run_keys]
        checked = [v for v in items if not _blank(v)]
        passed = sum(1 for v in checked if str(v).strip().lower() == "pass")
        if not checked:
            out.append(("ตรวจสอบด้วยสายตา", "ผ่านทุกรายการ", "–", "na"))
        else:
            out.append(("ตรวจสอบด้วยสายตา", "ผ่านทุกรายการ", f"ผ่าน {passed} จาก {len(items)} รายการ",
                        "ok" if passed == len(items) else "bad"))
        return out

    def summary_section(self):
        R = self.RES
        overall = ""
        assess = (R.get("overall_assessment") or "").strip()
        text = R.get("summary_text")
        if assess in ("ok", "warn", "bad") or not _blank(text):
            body = (f'<td style="border:1.5px solid {{fg}};{{left}}padding:9px 12px;font-size:10px">'
                    + E(text).replace("\n", "<br>") + "</td>") if not _blank(text) else ""
            if assess in ("ok", "warn", "bad"):
                lab, fg, bg = ST[assess]
                head = (f'<td style="border:1.5px solid {fg};background:{bg};padding:9px 12px;width:34%">'
                        f'<div style="font-size:8.5px;color:{MUTED};letter-spacing:.02em">ผลการประเมินโดยรวม</div>'
                        f'<div style="font-size:16px;font-weight:800;color:{fg}">{lab}</div></td>')
                body = body.format(fg=fg, left="border-left:none;")
            else:
                head = ""
                body = body.format(fg=RULE, left="")
            overall = f'<table style="width:100%;border-collapse:collapse;margin-bottom:8px"><tr>{head}{body}</tr></table>'

        cks = self.checks()
        rows = [[str(i + 1), f"<b>{E(n)}</b>", E(c), m, _st(t)] for i, (n, c, m, t) in enumerate(cks)]
        tints = [{4: _tint(t)} for *_, t in cks]
        tbl = _table(["ลำดับ", "รายการ", "เกณฑ์การยอมรับ", "ผลการวัด", "ผลประเมิน"], rows,
                     ["6%", "21%", "25%", "33%", "15%"], ["center", "left", "left", "left", "left"], fs=9.5, tints=tints)
        return self.sec("สรุปผลการตรวจสอบ", overall + tbl, en="Summary of findings")

    def recommendations(self):
        raw = self.RES.get("recommendations")
        try:
            items = json.loads(raw) if isinstance(raw, str) and raw.strip() else (raw or [])
        except ValueError:
            items = []
        items = [i for i in items if isinstance(i, dict) and not _blank(i.get("text"))]
        if not items:
            return ""
        rows, tints = [], []
        for n, it in enumerate(items, 1):
            p = (it.get("priority") or "").strip()
            rows.append([str(n), f"<b>{E(p)}</b>" if p else "–", E(it["text"]).replace("\n", "<br>")])
            tints.append({1: _tint(PRIORITY_TINT[p])} if p in PRIORITY_TINT else {})
        return self.sec("ข้อเสนอแนะ", _table(["ลำดับ", "ความเร่งด่วน", "การดำเนินการ"], rows, ["6%", "18%", "76%"],
                                               ["center", "left", "left"], tints=tints), en="Recommendations")

    # -------------------------------------------------------- page 2
    def hydraulic_section(self):
        P, C = self.P, self.CAL

        def dev_row(name, a, au, b, bu, d):
            av, bv = _num(a), _num(b)
            if av is None and bv is None:
                return None
            same = _blank(au) or _blank(bu) or _unit_key(au) == _unit_key(bu)
            unit = _unit(bu or au) if same else ""
            sa = _fmt(a, d) + ("" if same else f" {_unit(au)}")
            sb = _fmt(b, d) + ("" if same else f" {_unit(bu)}")
            if av and bv is not None and same:
                p = (bv - av) / av * 100
                t = "ok" if abs(p) <= 5 else "warn" if abs(p) <= 10 else "bad"
                return [E(name), unit, sa, sb, f"{p:+.1f} %", _st(t)], t
            return [E(name), unit, sa, sb, "–" if same else "หน่วยต่างกัน", _st("na")], "na"

        spec = [
            ("ความเร็วรอบ", P.get("pump_speed"), P.get("pump_speed_unit") or "rpm", C.get("test_speed"), C.get("test_speed_unit"), 0),
            ("Flow", P.get("design_flow"), P.get("design_flow_unit"), C.get("flow_ope"), C.get("flow_ope_unit"), 2),
            ("Head", P.get("design_head"), P.get("design_head_unit"), C.get("head_ope"), C.get("head_ope_unit"), 2),
            ("Shaft power", P.get("power_required_cal"), P.get("power_required_cal_unit"), C.get("shaft_ope"), C.get("shaft_ope_unit"), 2),
        ]
        rows, tints = [], []
        for s in spec:
            r = dev_row(*s)
            if r:
                rows.append(r[0])
                tints.append({5: _tint(r[1])})

        eff_d = _num(P.get("pump_efficiency"))
        hyd, shaft = _num(C.get("hyd_power_measure")), _num(C.get("shaft_ope"))
        eff_m = hyd / shaft * 100 if hyd and shaft and _unit_key(C.get("hyd_power_measure_unit")) == _unit_key(C.get("shaft_ope_unit")) else None
        if eff_d is not None or eff_m is not None:
            if eff_d is not None and eff_m is not None:
                dp = eff_m - eff_d
                t = "ok" if dp >= -5 else "warn" if dp >= -10 else "bad"
                rows.append(["ประสิทธิภาพปั๊ม", "%", f"{eff_d:.1f}", f"{eff_m:.1f}", f"{dp:+.1f} จุด", _st(t)])
            else:
                t = "na"
                rows.append(["ประสิทธิภาพปั๊ม", "%", _fmt(eff_d, 1) if eff_d is not None else "–",
                             f"{eff_m:.1f}" if eff_m is not None else "–", "–", _st(t)])
            tints.append({5: _tint(t)})

        nr, na = _num(P.get("npshr")), _num(C.get("npsha"))
        if nr is not None or na is not None:
            if nr is not None and na is not None:
                margin = na - nr
                t = "ok" if margin >= 0.5 else "bad"
                diff = f"เผื่อ {margin:.2f}"
            else:
                t, diff = "na", "–"
            rows.append(["NPSH (r / a)", "m", _fmt(nr), _fmt(na), diff, _st(t)])
            tints.append({5: _tint(t)})

        inner = ""
        if rows:
            inner = _table(["พารามิเตอร์", "หน่วย", "ค่าออกแบบ", "ค่าที่วัดได้", "ความต่าง", "ผลประเมิน"], rows,
                           ["24%", "10%", "15%", "15%", "17%", "19%"], ["left", "left", "right", "right", "right", "left"], tints=tints)
        if self.curve_chart:
            dia = P.get("design_impeller_dia")
            cap = (f'รูปที่ 1 — Factory curve {E(P.get("pump_model"))}'
                   + (f' ที่ {E(P.get("pump_speed"))} rpm' if not _blank(P.get("pump_speed")) else "")
                   + (f" ใบพัด Ø{E(dia)} mm" if not _blank(dia) else "") + " แสดงจุดออกแบบและจุดทำงานที่วัดได้")
            inner += (f'<div style="border:0.75px solid {RULE};padding:6px;margin-top:8px;break-inside:avoid">'
                      f'<img src="{self.curve_chart}" alt="Pump curve" style="max-width:100%;max-height:290px;display:block;margin:0 auto">'
                      f'<div style="font-size:8.5px;color:{MUTED};text-align:center;margin-top:3px">{cap}</div></div>')
        if not inner:
            return ""
        return self.sec("สมรรถนะทางชลศาสตร์ — ค่าออกแบบเทียบค่าที่วัดได้", inner, en="Hydraulic performance", mt=0, cls="newpage")

    def electrical_section(self):
        P, C = self.P, self.CAL
        rated_i = _num(P.get("motor_rated_current"))
        rows, tints = [], []
        cur = [_num(C.get(k)) for k in ("current_i1_ope", "current_i2_ope", "current_i3_ope")]
        have = [x for x in cur if x is not None]
        avg = _num(C.get("i_avg_ope"))
        if avg is None and have:
            avg = sum(have) / len(have)
        if have:
            rows.append(["กระแส L1 / L2 / L3", "A", " / ".join(f"{x:.1f}" if x is not None else "–" for x in cur),
                         f"พิกัด {rated_i:.1f}" if rated_i else "–", _st("na")])
            tints.append({4: _tint("na")})
        if avg is not None:
            if rated_i:
                pct = avg / rated_i * 100
                t = "ok" if pct <= 100 else "warn" if pct <= 110 else "bad"
                ref = f"{pct:.0f} % ของพิกัด"
            else:
                t, ref = "na", "–"
            rows.append(["กระแสเฉลี่ย", "A", f"{avg:.1f}", ref, _st(t)])
            tints.append({4: _tint(t)})
            if rows and rows[0][0].startswith("กระแส L1"):
                rows[0][4] = _st(t)
                tints[0] = {4: _tint(t)}
        if len(have) == 3 and avg:
            imb = max(abs(x - avg) for x in have) / avg * 100
            t = "ok" if imb <= 5 else "warn" if imb <= 10 else "bad"
            rows.append(["กระแสไม่สมดุล", "%", f"{imb:.1f}", "ไม่เกิน 5 %", _st(t)])
            tints.append({4: _tint(t)})
        v, vr = _num(C.get("v_avg_ope")), _num(P.get("voltage"))
        if v is not None:
            if vr:
                t = "ok" if abs(v - vr) / vr <= 0.10 else "warn"
                ref = f"ระบุ {vr:g} (±10 %)"
            else:
                t, ref = "na", "–"
            rows.append(["แรงดันไฟฟ้า", "V", f"{v:,.0f}", ref, _st(t)])
            tints.append({4: _tint(t)})
        mp = _num(C.get("motor_power"))
        if mp is not None:
            if self.kw:
                pct = mp / self.kw * 100
                t = "ok" if pct <= 100 else "warn" if pct <= 110 else "bad"
                ref = f"{pct:.0f} % ของพิกัด {self.kw:g} kW"
            else:
                t, ref = "na", "–"
            rows.append(["กำลังไฟฟ้าเข้ามอเตอร์", _unit(C.get("motor_power_unit")) or "kW", f"{mp:,.2f}", ref, _st(t)])
            tints.append({4: _tint(t)})
        if not rows:
            return ""
        return self.sec("ค่าทางไฟฟ้า", _table(["พารามิเตอร์", "หน่วย", "ค่าที่วัดได้", "ค่าอ้างอิง", "ผลประเมิน"], rows,
                                               ["28%", "9%", "20%", "24%", "19%"], ["left", "left", "right", "left", "left"], tints=tints),
                        en="Electrical measurements")

    def process_section(self):
        C = self.CAL

        def v(key, d=2):
            val = C.get(key)
            return f"{_fmt(val, d)} {_unit(C.get(key + '_unit'))}".strip() if not _blank(val) else ""

        def pair(a, b):
            if not a and not b:
                return ""
            return f"{a or '–'} / {b or '–'}"

        items = [
            ("ความดันด้านดูด / ด้านส่ง", pair(v("suction_pres_ope"), v("discharge_pres_ope"))),
            ("ความดันแตกต่าง", v("diff_pres_ope")),
            ("อุณหภูมิของเหลว / สภาพแวดล้อม", pair(v("liquid_temp", 1), v("env_temp", 1))),
            ("อุณหภูมิ Bearing housing", v("bearing_housing_temp", 1)),
            ("ความเร็วของเหลวด้านดูด / ด้านส่ง", pair(v("suction_fluid_velo"), v("discharge_fluid_velo"))),
            ("กำลังทางชลศาสตร์", v("hyd_power_measure")),
            ("NPSHa (actual)", v("npsha_actual")),
            ("Shut-off head / Head สูงสุด", pair(v("head_shut"), v("head_max"))),
        ]
        pairs = [(k, val) for k, val in items if val]
        inner = _info(pairs) if pairs else ""
        remark = C.get("remarks")
        if not _blank(remark):
            inner += f'<div style="margin-top:5px;font-size:9.5px"><b>หมายเหตุ:</b> {E(remark)}</div>'
        if not inner:
            return ""
        return self.sec("สภาวะการทำงาน", inner, en="Process conditions")

    # -------------------------------------------------------- page 3
    def vibration_section(self):
        V = self.VIB
        W, S = 698, 698 / 1100
        boxes, conns = "", ""
        svg = _PUMP_TRAIN_SVG
        parts = svg.split("<polyline")
        for k, (badge, eq, sd, name, lx) in enumerate(POINTS, start=1):
            worst = self.point_worst(eq, sd)
            fg = ST[worst][1] if worst != "na" else "#6b7280"
            if k < len(parts):
                parts[k] = parts[k].replace("#15803d", fg)
            cx, bw = lx * S, 132
            lines = ""
            for lab, ax in AXES:
                val = self.vel(eq, sd, ax)
                z, t = self.zone(val)
                lines += (f'<tr><td style="padding:1px 4px;color:{MUTED}">{lab}</td>'
                          f'<td style="padding:1px 4px;text-align:right;font-weight:700">{f"{val:.2f}" if val is not None else "–"}</td>'
                          f'<td style="padding:1px 4px;text-align:center;font-weight:800;color:{ST[t][1]};background:{ST[t][2]}">{z or "–"}</td></tr>')
            temp = V.get(f"temp_{eq}_{sd}")
            temp_s = f"{_fmt(temp, 1)} °C" if not _blank(temp) else ""
            boxes += (f'<div style="position:absolute;left:{cx - bw / 2:.0f}px;top:0;width:{bw}px;border:1px solid {fg};background:#fff;font-size:9px">'
                      f'<div style="background:{fg};color:#fff;font-weight:700;padding:2px 6px;display:flex;justify-content:space-between">'
                      f'<span>{badge} · {name}</span><span>{temp_s}</span></div>'
                      f'<table style="width:100%;border-collapse:collapse"><tr style="color:{MUTED};font-size:7.5px;background:{HEAD}">'
                      f'<td style="padding:1px 4px">Dir.</td><td style="padding:1px 4px;text-align:right">mm/s</td>'
                      f'<td style="padding:1px 4px;text-align:center">Zone</td></tr>{lines}</table></div>')
            conns += f'<div style="position:absolute;left:{lx * S - 0.8:.1f}px;top:68px;width:1.6px;height:16px;background:{fg}"></div>'
        svg = "<polyline".join(parts).replace(
            'class="block w-full h-auto"', f'width="{W}" height="{412 * S:.0f}" style="display:block;width:{W}px;height:{412 * S:.0f}px"')
        top = 68 + 16 - 66 * S
        diag = (f'<div style="position:relative;height:{top + 412 * S:.0f}px;margin-top:8px">{boxes}'
                f'<div style="position:absolute;left:0;top:{top:.0f}px;width:{W}px">{svg}</div>{conns}</div>'
                f'<div style="font-size:8.5px;color:{MUTED};text-align:center">รูปที่ 2 — จุดวัด A–D ค่า Velocity RMS หน่วย mm/s '
                f'(H แนวนอน, V แนวตั้ง, A แนวแกน) อุณหภูมิ Bearing (°C) แสดงที่หัวกล่อง</div>')
        kw = f"มอเตอร์ {self.kw:g} kW" if self.kw is not None else "ไม่ทราบกำลังมอเตอร์"
        note = f"{ISO_NAME}, {self.iso} ({kw})"
        if not _blank(V.get("env_vibration")):
            note += f' · การสั่นของพื้นที่ {_fmt(V.get("env_vibration"))} mm/s'
        out = self.sec("การสั่นสะเทือนและอุณหภูมิ Bearing", diag, en="Vibration", note=note, mt=0, cls="newpage")

        a, b, c = self.limits
        crit = _table(["Zone", "Velocity RMS " + _u("(mm/s)"), "ความหมาย"], [
            ["A", f"≤ {a}", "เครื่องใหม่ที่เพิ่งติดตั้ง"], ["B", f"{a} – {b}", "ใช้งานระยะยาวได้ไม่มีข้อจำกัด"],
            ["C", f"{b} – {c}", "ใช้งานระยะยาวได้แบบมีข้อจำกัด ควรวางแผนแก้ไข"], ["D", f"> {c}", "ระดับที่อาจทำให้เครื่องเสียหาย"]],
            ["12%", "30%", "58%"], fs=9, tints=[{0: _tint("ok")}, {0: _tint("ok")}, {0: _tint("warn")}, {0: _tint("bad")}])
        out += self._sec("", f"เกณฑ์การประเมิน {ISO_NAME} ({self.iso})", crit, en="Evaluation criteria")

        def raw(prefix):
            rows = [[f"<b>{b_}</b>", n] + [_fmt(V.get(f"{prefix}_{eq}_{sd}_{ax}")) for _, ax in AXES] for b_, eq, sd, n, _ in POINTS]
            return rows if any(c_ != "–" for r in rows for c_ in r[2:]) else None

        w, al = ["9%", "31%", "20%", "20%", "20%"], ["center", "left", "right", "right", "right"]
        acc, dis = raw("a"), raw("d")
        cells = []
        if acc:
            cells.append(_sub("ความเร่ง (Acceleration)", "RMS") + _table(["Pt.", "Position", "H " + _u("(m/s²)"), "V " + _u("(m/s²)"), "A " + _u("(m/s²)")], acc, w, al, fs=8.5))
        if dis:
            cells.append(_sub("ระยะขจัด (Displacement)", "Peak-to-peak") + _table(["Pt.", "Position", "H " + _u("(µm)"), "V " + _u("(µm)"), "A " + _u("(µm)")], dis, w, al, fs=8.5))
        data = ""
        if cells:
            if len(cells) == 2:
                data = (f'<table style="width:100%;border-collapse:collapse"><tr><td style="width:49%;vertical-align:top;padding:0">{cells[0]}</td>'
                        f'<td style="width:2%"></td><td style="width:49%;vertical-align:top;padding:0">{cells[1]}</td></tr></table>')
            else:
                data = cells[0]
        times = [[f"<b>{b_}</b>", n] + [_dash(V.get(f"{eq}_{sd}_{TIME_FIELD[ax]}_date")) for _, ax in AXES] for b_, eq, sd, n, _ in POINTS]
        if any(c_ != "–" for r in times for c_ in r[2:]):
            data += ('<div style="height:8px"></div>' if data else "") + _sub("เวลาที่บันทึกค่า", "Measurement time stamps") + _table(
                ["Pt.", "Position", "H", "V", "A"], times, ["6%", "16%", "26%", "26%", "26%"], ["center", "left", "left", "left", "left"], fs=8.5)
        if data:
            out += self._sec("", "ข้อมูลการสั่นสะเทือนตามจุดวัด", data, en="Vibration data by measurement point")
        return out

    # -------------------------------------------------------- page 4
    def visual_section(self):
        def col(keys):
            out = []
            for k in keys:
                v = (self.VIS.get(f"{k}_check") or "").strip()
                res = ({"pass": f'<span style="color:{ST["ok"][1]};font-weight:700">ผ่าน</span>',
                        "not pass": f'<span style="color:{ST["bad"][1]};font-weight:700">ไม่ผ่าน</span>'}
                       .get(v.lower(), "–"))
                rem = self.VIS.get(f"{k}_remark")
                lab = E(VISUAL_LABELS.get(k, k.replace("_", " ").title())) + (_muted(E(rem)) if not _blank(rem) else "")
                out.append((lab, res, v.lower() == "not pass"))
            return out

        gen, run = col(self.gen_keys), col(self.run_keys)
        n = max(len(gen), len(run))
        rows, tints = [], []
        for i in range(n):
            a = gen[i] if i < len(gen) else None
            b = run[i] if i < len(run) else None
            rows.append([str(i + 1) if a else "", a[0] if a else "", a[1] if a else "",
                         str(i + 1) if b else "", b[0] if b else "", b[1] if b else ""])
            t = {}
            if a and a[2]:
                t[2] = _tint("bad")
            if b and b[2]:
                t[5] = _tint("bad")
            tints.append(t)
        inner = _table(["ลำดับ", "ขณะหยุดเครื่อง", "ผล", "ลำดับ", "ขณะเดินเครื่อง", "ผล"], rows,
                       ["6%", "30%", "14%", "6%", "30%", "14%"], ["center", "left", "center", "center", "left", "center"], fs=9, tints=tints)
        if not _blank(self.VIS.get("remarks_check")):
            inner += f'<div style="margin-top:5px;font-size:9.5px"><b>หมายเหตุ:</b> {E(self.VIS.get("remarks_check"))}</div>'
        return self.sec("การตรวจสอบด้วยสายตา", inner, en="Visual inspection", mt=0, cls="newpage")

    def evaluation_section(self):
        R, C, P = self.RES, self.CAL, self.P

        def vu(key, src, d=2):
            val = src.get(key)
            return f"{_fmt(val, d)} {_unit(src.get(key + '_unit'))}".strip() if not _blank(val) else "–"

        CHK = [
            ("ช่วง Flow ใช้งาน", "30–110 % ของ BEP", "range_30_110", ""),
            ("ความต่างจาก Factory curve", "Head / Flow เทียบ Curve", "pump_standard", ""),
            ("NPSH (Cavitation)", "NPSHa > NPSHr + 0.5 m", "npshr_npsha",
             f'ความดันด้านดูด {vu("suction_pres_ope", C)} · ความดันไอ {vu("vapor_pressure", P)} · NPSHa {vu("npsha_actual", C)}'),
            ("กำลัง (Power)", "ISO 9906", "power",
             f'กำลังทางชลศาสตร์ที่วัดได้ {vu("hyd_power_measure", C)} · กำลังมอเตอร์ {vu("motor_power", C)}'),
            ("อุณหภูมิของไหล", "ไม่เกินค่าสูงสุดของปั๊ม", "fluid_temp",
             f'วัดได้ {vu("liquid_temp", C, 1)} · ปั๊มรับได้สูงสุด {_fmt(P.get("pump_max_temp"), 0)} °C'),
            ("อุณหภูมิ Bearing housing", "ต่ำกว่า 70 °C", "bearing_temp", ""),
        ]
        rows, tints = [], []
        for i, (name, crit, key, extra) in enumerate(CHK, 1):
            res, sug = R.get(f"{key}_result"), R.get(f"{key}_suggest")
            t = _check_status(res, sug)
            rows.append([str(i), f"<b>{E(name)}</b>" + _muted(E(crit)), _dash(res) + (_muted(extra) if extra else ""),
                         _dash(sug), _dash(R.get(f"{key}_remark")), _st(t)])
            tints.append({5: _tint(t)})
        return self.sec("การประเมินสมรรถนะ", _table(["ลำดับ", "รายการ / เกณฑ์", "ผลการตรวจ", "ข้อเสนอแนะ", "หมายเหตุ", "ผลประเมิน"], rows,
                                                    ["5%", "17%", "31%", "26%", "8%", "13%"], ["center", "left", "left", "left", "left", "left"],
                                                    fs=8.5, tints=tints), en="Performance evaluation")

    # -------------------------------------------------------- page 5
    def additional_section(self):
        G = [("ความเร็วรอบ (Speed)", "speed"), ("อัตราการไหล (Flow)", "flow"), ("NPSHr", "npshr"),
             ("ความเร็วของเหลว (Velocity)", "velocity"), ("จุดเดือด (Boiling point)", "boiling_point"),
             ("กระแสไฟฟ้า (Current)", "current"), ("API", "api"), ("Buffer", "buffer"), ("Bearing", "bearing"),
             ("การสั่นสะเทือน (Vibration)", "vibration")]
        items = [(lab, self.RES.get(f"{k}_suggest")) for lab, k in G if not _blank(self.RES.get(f"{k}_suggest"))]
        if not items:
            return ""
        rows = [[str(i), E(lab), E(v)] for i, (lab, v) in enumerate(items, 1)]
        return self.sec("ข้อเสนอแนะเพิ่มเติม", _table(["ลำดับ", "รายการ", "ข้อเสนอแนะ"], rows, ["6%", "28%", "66%"],
                                                      ["center", "left", "left"], fs=9), en="Additional suggestions", mt=0, cls="newpage")

    def vibration_suggest_section(self, first):
        Vs = [("ปั๊ม — Velocity", "v_pump"), ("มอเตอร์ — Velocity", "v_motor"),
              ("ปั๊ม — Acceleration", "a_pump"), ("มอเตอร์ — Acceleration", "a_motor")]
        items = [(lab, self.RES.get(f"{k}_suggest"), self.RES.get(f"{k}_remark")) for lab, k in Vs
                 if not _blank(self.RES.get(f"{k}_suggest")) or not _blank(self.RES.get(f"{k}_remark"))]
        if not items:
            return ""
        rows = [[str(i), E(lab), _dash(s), _dash(r)] for i, (lab, s, r) in enumerate(items, 1)]
        return self.sec("ข้อเสนอแนะด้านการสั่นสะเทือน", _table(["ลำดับ", "รายการ", "ข้อเสนอแนะ", "หมายเหตุ"], rows,
                                                               ["5%", "22%", "48%", "25%"], ["center", "left", "left", "left"], fs=9),
                        en="Vibration suggestions", **({"mt": 0, "cls": "newpage"} if first else {}))

    def approval_section(self, first):
        name = E(self.RC.get("inspector_name"))
        pos = E(self.RES.get("inspector_position"))
        rows = [["<b>ผู้ตรวจสอบ</b>", name, pos, "", ""], ["<b>ผู้ทบทวน</b>", "", "", "", ""],
                ["<b>ผู้อนุมัติ</b>", "", "", "", ""], ["<b>ผู้รับรายงาน (ลูกค้า)</b>", "", "", "", ""]]
        tbl = _table(["", "ชื่อ", "ตำแหน่ง", "ลายมือชื่อ", "วันที่"], rows, ["22%", "22%", "20%", "22%", "14%"],
                     tints=[{0: f"background:{HEAD};", 3: "height:30px;"}] * 4)
        return self.sec("การอนุมัติ", f'<div style="break-inside:avoid">{tbl}</div>', en="Approval",
                        **({"mt": 0, "cls": "newpage"} if first else {}))

    # -------------------------------------------------------- document
    def html(self):
        self.n = 0
        body = self.info_section() + self.summary_section() + self.recommendations()
        body += self.hydraulic_section() + self.electrical_section() + self.process_section()
        body += self.vibration_section()
        body += self.visual_section() + self.evaluation_section()
        add = self.additional_section()
        vs = self.vibration_suggest_section(first=not add)
        body += add + vs + self.approval_section(first=not add and not vs)
        css = f"""
@page {{ size: A4; margin: 132px 48px 56px 48px;
  @top-left {{ content: element(hdr); width: 100%; vertical-align: bottom; padding-bottom: 6px; }}
  @bottom-left {{ content: element(ftr); width: 100%; vertical-align: top; padding-top: 10px; }} }}
html {{ font-family: {FONT}; color: {INK}; font-size: 10px; line-height: 1.4; }}
body {{ margin: 0; }}
#hdr {{ position: running(hdr); width: 698px; font-size: 10px; }}
#ftr {{ position: running(ftr); width: 698px; }}
.pageno::after {{ content: counter(page) " / " counter(pages); }}
section.newpage {{ break-before: page; }}
h2 {{ break-after: avoid; }}
tr {{ break-inside: avoid; }}
thead {{ display: table-header-group; }}
"""
        return (f"<!doctype html><html lang='th'><head><meta charset='utf-8'><style>{css}</style></head>"
                f"<body>{self.header()}{self.footer()}{body}</body></html>")


def render_report_pdf(**kwargs) -> bytes:
    from weasyprint import HTML  # imported here so the HTML builder can be used without it
    return HTML(string=ReportV2(**kwargs).html()).write_pdf()
