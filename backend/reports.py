"""Server-side MIS report generator computed strictly from the live database.

Supports JSON, CSV, and valid PDF export (pure Python PDF 1.4 writer with zero
external C dependencies) filtered by state, district, sector, or project_id.
"""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from backend.db.models import Household, Parcel, Project, RnREntitlement


def compute_mis_summary(
    db: Session,
    *,
    state: Optional[str] = None,
    district: Optional[str] = None,
    sector: Optional[str] = None,
    project_id: Optional[str] = None,
) -> Dict[str, Any]:
    q = db.query(Project)
    if state:
        q = q.filter(Project.state == state)
    if district:
        q = q.filter(Project.district == district)
    if sector:
        q = q.filter(Project.sector == sector.upper())
    if project_id:
        q = q.filter(Project.project_id == project_id)
    projects = q.order_by(Project.project_id.asc()).all()

    rows: List[Dict[str, Any]] = []
    totals = {
        "projects_count": len(projects),
        "parcels_count": 0,
        "ready_parcels": 0,
        "court_stay_parcels": 0,
        "target_area_ha": 0.0,
        "notified_area_ha": 0.0,
        "acquired_area_ha": 0.0,
        "sanctioned_inr": 0.0,
        "disbursed_inr": 0.0,
        "affected_households": 0,
        "displaced_households": 0,
        "rnr_disbursed_count": 0,
    }

    def count_if(condition):
        return func.sum(case((condition, 1), else_=0))

    ids = [p.project_id for p in projects]
    parcel_figures = {
        pid: figures
        for pid, *figures in db.query(
            Parcel.project_id,
            func.count(),
            count_if(Parcel.state_status.in_(("ConstructionReady", "PossessionHandedOver"))),
            count_if(Parcel.has_court_stay.is_(True)),
            func.sum(Parcel.sanctioned_amount_inr),
            func.sum(Parcel.disbursed_amount_inr),
        )
        .filter(Parcel.project_id.in_(ids))
        .group_by(Parcel.project_id)
    }
    household_figures = {
        pid: figures
        for pid, *figures in db.query(Household.project_id, func.count(), count_if(Household.is_displaced.is_(True)))
        .filter(Household.project_id.in_(ids))
        .group_by(Household.project_id)
    }
    rnr_figures = {
        pid: count
        for pid, count in db.query(Household.project_id, func.count())
        .join(RnREntitlement, RnREntitlement.household_id == Household.id)
        .filter(Household.project_id.in_(ids), RnREntitlement.status == "DISBURSED")
        .group_by(Household.project_id)
    }

    for p in projects:
        parcels_count, p_ready, p_stay, p_sanc, p_disb = parcel_figures.get(p.project_id, (0, 0, 0, 0.0, 0.0))
        household_count, p_disp = household_figures.get(p.project_id, (0, 0))
        rnr_done = rnr_figures.get(p.project_id, 0)

        row = {
            "project_id": p.project_id,
            "project_name": p.project_name,
            "sector": p.sector,
            "statutory_act": p.statutory_act,
            "state": p.state,
            "district": p.district,
            "alignment_length_km": round(p.alignment_length_km, 2),
            "target_area_ha": round(p.target_area_ha, 2),
            "notified_area_ha": round(p.notified_area_ha, 2),
            "acquired_area_ha": round(p.acquired_area_ha, 2),
            "parcels_count": parcels_count,
            "ready_parcels": p_ready,
            "court_stay_parcels": p_stay,
            "sanctioned_inr": round(p_sanc, 2),
            "disbursed_inr": round(p_disb, 2),
            "affected_households": household_count,
            "displaced_households": p_disp,
            "rnr_disbursed_count": rnr_done,
            "is_synthetic": p.is_synthetic,
        }
        rows.append(row)

        totals["parcels_count"] += parcels_count
        totals["ready_parcels"] += p_ready
        totals["court_stay_parcels"] += p_stay
        totals["target_area_ha"] = round(totals["target_area_ha"] + p.target_area_ha, 2)
        totals["notified_area_ha"] = round(totals["notified_area_ha"] + p.notified_area_ha, 2)
        totals["acquired_area_ha"] = round(totals["acquired_area_ha"] + p.acquired_area_ha, 2)
        totals["sanctioned_inr"] = round(totals["sanctioned_inr"] + p_sanc, 2)
        totals["disbursed_inr"] = round(totals["disbursed_inr"] + p_disb, 2)
        totals["affected_households"] += household_count
        totals["displaced_households"] += p_disp
        totals["rnr_disbursed_count"] += rnr_done

    totals["disbursement_percent"] = (
        round(totals["disbursed_inr"] / totals["sanctioned_inr"] * 100.0, 2)
        if totals["sanctioned_inr"] > 0
        else 0.0
    )
    totals["readiness_percent"] = (
        round(totals["ready_parcels"] / totals["parcels_count"] * 100.0, 2)
        if totals["parcels_count"] > 0
        else 0.0
    )

    return {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source": "LIVE_DATABASE",
        "filters": {
            "state": state,
            "district": district,
            "sector": sector,
            "project_id": project_id,
        },
        "totals": totals,
        "projects": rows,
    }


def render_mis_csv(report: Dict[str, Any]) -> bytes:
    buf = io.StringIO()
    cols = [
        "project_id",
        "project_name",
        "sector",
        "statutory_act",
        "state",
        "district",
        "target_area_ha",
        "notified_area_ha",
        "acquired_area_ha",
        "parcels_count",
        "ready_parcels",
        "court_stay_parcels",
        "sanctioned_inr",
        "disbursed_inr",
        "affected_households",
        "displaced_households",
        "rnr_disbursed_count",
        "is_synthetic",
    ]
    writer = csv.DictWriter(buf, fieldnames=cols)
    writer.writeheader()
    for row in report["projects"]:
        writer.writerow({c: row.get(c, "") for c in cols})
    return buf.getvalue().encode("utf-8")


def _pdf_escape(text: str) -> str:
    ascii_text = text.encode("ascii", errors="replace").decode("ascii")
    return ascii_text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def render_mis_pdf(report: Dict[str, Any]) -> bytes:
    """Minimal dependency-free PDF 1.4 generator for server-side MIS briefings."""
    lines: List[str] = [
        "DHARTI - National Land Acquisition & Management MIS Report",
        f"Generated UTC: {report['generated_at_utc']}",
        "Source: Live Database Control Plane (DoLR / Multi-Sector)",
        "-" * 78,
        f"Projects: {report['totals']['projects_count']} | Parcels: {report['totals']['parcels_count']} | Ready: {report['totals']['ready_parcels']} ({report['totals']['readiness_percent']}%)",
        f"Area (Ha): Target {report['totals']['target_area_ha']} | Notified {report['totals']['notified_area_ha']} | Acquired {report['totals']['acquired_area_ha']}",
        f"Compensation (INR): Sanctioned {report['totals']['sanctioned_inr']:,.2f} | Disbursed {report['totals']['disbursed_inr']:,.2f} ({report['totals']['disbursement_percent']}%)",
        f"Households: Affected {report['totals']['affected_households']} | Displaced {report['totals']['displaced_households']} | R&R Disbursed {report['totals']['rnr_disbursed_count']}",
        f"Active Court Stay Parcels: {report['totals']['court_stay_parcels']}",
        "-" * 78,
        "PROJECT BREAKDOWN:",
    ]
    for p in report["projects"][:35]:
        tag = "[SYNTHETIC]" if p["is_synthetic"] else "[IMPORTED]"
        lines.append(
            f"{p['project_id']} | {p['sector']} | {p['state']}/{p['district']} | "
            f"Parcels {p['ready_parcels']}/{p['parcels_count']} | Stay {p['court_stay_parcels']} | {tag}"
        )

    stream_cmds = ["BT", "/F1 9 Tf", "40 760 Td", "13 TL"]
    for idx, line in enumerate(lines):
        esc = _pdf_escape(line[:110])
        if idx == 0:
            stream_cmds.append(f"({esc}) Tj")
        else:
            stream_cmds.append(f"T* ({esc}) Tj")
    stream_cmds.append("ET")
    content_bytes = "\n".join(stream_cmds).encode("ascii")

    objs: List[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(content_bytes)} >>\nstream\n".encode("ascii") + content_bytes + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n",
    ]

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(out)
