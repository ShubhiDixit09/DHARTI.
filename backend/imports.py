"""Real bulk importers for department-standard formats (RoR CSV, GeoJSON, KML, PFMS CSV).

Every row is validated on its own: a bad row is rejected or quarantined with a reason and
never stops the rest of the file. Values missing from the file (ULPIN, chainage, UTR) stay
empty. Areas are measured from the polygon on the WGS84 ellipsoid.
"""

from __future__ import annotations

import csv
import hashlib
import io
import json
import math
import uuid
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from typing import Any, Callable, Dict, Iterable, List, Optional, Tuple

from pyproj import Geod
from shapely import wkt as shapely_wkt
from shapely.errors import ShapelyError
from shapely.geometry import MultiPolygon, Polygon, shape
from shapely.geometry.polygon import orient
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.orm import Session

from backend.audit import append_audit_event
from backend.db.models import IngestionJob, Parcel, ParcelOwner, Payment, Project, User
from backend.lifecycle import active_award
from backend.places_api import VillageFinder
from backend.security import mask_identifier


def _new_job(db: Session, fmt: str, filename: str, raw_bytes: bytes, project_id: Optional[str], actor: User) -> IngestionJob:
    job = IngestionJob(
        job_uid=f"IMP-{uuid.uuid4().hex[:10].upper()}",
        source_format=fmt,
        filename=filename[:255],
        file_sha256=hashlib.sha256(raw_bytes).hexdigest(),
        project_id=project_id,
        status="PROCESSING",
        submitted_by=actor.email,
    )
    db.add(job)
    db.flush()
    return job


def _finish_job(
    db: Session,
    job: IngestionJob,
    total: int,
    accepted: int,
    quarantined: int,
    rejected: int,
    errors: List[Dict[str, Any]],
    actor: User,
    ip_address: Optional[str] = None,
) -> IngestionJob:
    job.records_total = total
    job.records_accepted = accepted
    job.records_quarantined = quarantined
    job.records_rejected = rejected
    job.errors_json = json.dumps(errors[:100], ensure_ascii=False)
    job.status = "COMPLETED" if rejected == 0 else ("PARTIAL" if accepted + quarantined > 0 else "FAILED")
    append_audit_event(
        db,
        actor_user_id=actor.id,
        actor_email=actor.email,
        actor_role=actor.role,
        action=f"BULK_IMPORT_{job.source_format}",
        entity_type="INGESTION_JOB",
        entity_id=job.job_uid,
        ip_address=ip_address,
        details={
            "project_id": job.project_id,
            "file_sha256": job.file_sha256,
            "total": total,
            "accepted": accepted,
            "quarantined": quarantined,
            "rejected": rejected,
        },
    )
    db.commit()
    db.refresh(job)
    return job


def _pick(row: Dict[str, Any], *keys: str, default: str = "") -> str:
    lower_map = {str(k).strip().lower(): v for k, v in row.items() if k is not None}
    for k in keys:
        if k.lower() in lower_map and lower_map[k.lower()] is not None:
            val = str(lower_map[k.lower()]).strip()
            if val:
                return val
    return default


class RowError(ValueError):
    """The row cannot be stored at all."""


class RowQuarantined(Exception):
    """The row is plausible but needs an officer's review, so nothing is stored from it."""


AREA_TOLERANCE_PCT = 1.0
PARCEL_STATUSES = {
    "Candidate", "Notified", "UnderObjection", "Declared", "Awarded", "PaymentPending",
    "InjunctionImposed", "ConstructionReady", "PossessionHandedOver", "Quarantined",
}
PAYMENT_STATUSES = {"PENDING", "ESCROW", "SETTLED", "FAILED"}
# Generous bounds for India; a point outside them usually means latitude and longitude are swapped.
INDIA_BOUNDS = (68.0, 6.0, 98.0, 38.0)
_GEOD = Geod(ellps="WGS84")


def _number(value: Any, label: str) -> Optional[float]:
    """Parses an optional number. Blank is None; anything unreadable is an error."""
    if value is None or str(value).strip() == "":
        return None
    try:
        number = float(str(value).replace(",", ""))
    except ValueError:
        raise RowError(f"{label} is not a number: '{value}'.")
    if not math.isfinite(number):
        raise RowError(f"{label} must be a finite number.")
    return number


def _amount(value: Any, label: str) -> Optional[float]:
    number = _number(value, label)
    if number is not None and number < 0:
        raise RowError(f"{label} cannot be negative.")
    return number


def polygon_area_sqm(geom) -> float:
    """Ellipsoidal area in square metres, subtracting holes."""
    parts = geom.geoms if isinstance(geom, MultiPolygon) else [geom]
    return round(sum(abs(_GEOD.geometry_area_perimeter(orient(part))[0]) for part in parts), 2)


def _check_geometry(geom):
    if geom.is_empty or geom.geom_type not in ("Polygon", "MultiPolygon"):
        raise RowError(f"Expected Polygon/MultiPolygon, got '{geom.geom_type}'.")
    bounds = geom.bounds
    if not all(math.isfinite(v) for v in bounds):
        raise RowError("Coordinates must be finite numbers.")
    min_x, min_y, max_x, max_y = INDIA_BOUNDS
    if bounds[0] < min_x or bounds[1] < min_y or bounds[2] > max_x or bounds[3] > max_y:
        raise RowError("Coordinates fall outside India. Expected EPSG:4326 in longitude, latitude order.")
    return geom


def _run_rows(
    db: Session, rows: Iterable[Tuple[Dict[str, Any], Any]], handle: Callable[[Any], List[str]]
) -> Tuple[int, int, int, int, List[Dict[str, Any]]]:
    """Runs handle(row) for each row in its own savepoint, so a failed row leaves nothing behind.

    handle returns review warnings; any warning counts the stored row as quarantined.
    """
    total = accepted = quarantined = rejected = 0
    errors: List[Dict[str, Any]] = []
    for label, row in rows:
        total += 1
        try:
            with db.begin_nested():
                warnings = handle(row)
                db.flush()
        except RowQuarantined as exc:
            quarantined += 1
            errors.append({**label, "warning": str(exc)})
        except RowError as exc:
            rejected += 1
            errors.append({**label, "error": str(exc)})
        except (IntegrityError, DataError):
            rejected += 1
            errors.append({**label, "error": "A value is too long or already belongs to another record (check parcel_code and ULPIN)."})
        else:
            if warnings:
                quarantined += 1
                errors.append({**label, "warning": " ".join(warnings)})
            else:
                accepted += 1
    return total, accepted, quarantined, rejected, errors


def _csv_rows(raw_bytes: bytes):
    reader = csv.DictReader(io.StringIO(raw_bytes.decode("utf-8-sig")))
    for row_num, row in enumerate(reader, start=2):
        yield {"row": row_num}, row


class _ParcelWriter:
    """Creates or updates one project's parcels, shared by the RoR, GeoJSON and KML importers."""

    def __init__(self, db: Session, project: Project):
        self.db = db
        self.project = project
        self.seen: set[int] = set()
        self.villages = VillageFinder(db)

    def find(self, parcel_code: str, survey_number: str, sub_division: str) -> Optional[Parcel]:
        if parcel_code:
            parcel = self.db.query(Parcel).filter(Parcel.parcel_code == parcel_code).first()
            if parcel and parcel.project_id != self.project.project_id:
                raise RowError(f"parcel_code '{parcel_code}' belongs to another project.")
            return parcel
        matches = (
            self.db.query(Parcel)
            .filter(
                Parcel.project_id == self.project.project_id,
                Parcel.survey_number == survey_number,
                Parcel.sub_division == sub_division,
            )
            .limit(2)
            .all()
        )
        if len(matches) > 1:
            raise RowError(f"Survey '{survey_number}' matches several parcels. Add a parcel_code column.")
        return matches[0] if matches else None

    def save(
        self,
        *,
        survey_number: str,
        sub_division: str = "",
        parcel_code: str = "",
        ulpin: str = "",
        state: str = "",
        district: str = "",
        taluk: str = "",
        village: str = "",
        side: str = "",
        status: str = "",
        ror_area: Optional[float] = None,
        declared_polygon_area: Optional[float] = None,
        chainage_start: Optional[float] = None,
        chainage_end: Optional[float] = None,
        sanctioned: Optional[float] = None,
        has_stay: Optional[bool] = None,
        geom=None,
    ) -> Tuple[Parcel, List[str]]:
        if status and status not in PARCEL_STATUSES:
            raise RowError(f"Unknown status '{status}'. Allowed: {', '.join(sorted(PARCEL_STATUSES))}.")
        if state and state.lower() != self.project.state.lower():
            raise RowError(f"Parcel state '{state}' differs from the project state '{self.project.state}'.")
        if (chainage_start is None) != (chainage_end is None):
            raise RowError("Give both chainage_start_km and chainage_end_km, or neither.")
        if chainage_start is not None and not 0 <= chainage_start < chainage_end:
            raise RowError("chainage_end_km must be greater than chainage_start_km, and neither can be negative.")
        for label, area in (("RoR area", ror_area), ("Polygon area", declared_polygon_area)):
            if area is not None and area <= 0:
                raise RowError(f"{label} must be greater than 0.")

        warnings: List[str] = []
        parcel = self.find(parcel_code, survey_number, sub_division)
        if parcel is None:
            suffix = f"-{sub_division}" if sub_division else ""
            parcel = Parcel(
                project_id=self.project.project_id,
                parcel_code=parcel_code or f"{self.project.project_id}-SY-{survey_number.replace('/', '_')}{suffix}",
                survey_number=survey_number,
                sub_division=sub_division,
                state=self.project.state,
                district=self.project.district,
                taluk=self.project.taluk,
                state_status="Notified",
                has_court_stay=False,
                geometry_valid=True,
            )
            self.db.add(parcel)
        elif parcel.id in self.seen:
            raise RowError("This parcel appears twice in the file. Put co-owners in one row, separated by semicolons.")

        if (status or sanctioned is not None) and parcel.id and active_award(self.db, parcel.id):
            raise RowError("This parcel has an award, so its status and sanctioned amount can't be changed by an import.")

        if geom is not None:
            measured = polygon_area_sqm(geom)
            parcel.geometry_wkt = geom.wkt
            parcel.geometry_geojson = json.dumps(geom.__geo_interface__)
            parcel.geometry_valid = bool(geom.is_valid)
            parcel.polygon_area_sqm = measured
            if geom.is_valid and declared_polygon_area and _variance_pct(measured, declared_polygon_area) > AREA_TOLERANCE_PCT:
                warnings.append(f"Stated polygon area {declared_polygon_area} sqm differs from the measured {measured} sqm.")
        elif declared_polygon_area is not None and not parcel.geometry_wkt:
            parcel.polygon_area_sqm = declared_polygon_area
        if ror_area is not None:
            parcel.ror_area_sqm = ror_area
        # With only one source of area there is nothing to compare, so both columns hold it.
        if parcel.polygon_area_sqm is None:
            parcel.polygon_area_sqm = parcel.ror_area_sqm
        if parcel.ror_area_sqm is None:
            parcel.ror_area_sqm = parcel.polygon_area_sqm

        for column, value in (
            ("ulpin", ulpin), ("district", district), ("taluk", taluk), ("village", village),
            ("carriageway_side", side.upper()), ("chainage_start_km", chainage_start),
            ("chainage_end_km", chainage_end), ("sanctioned_amount_inr", sanctioned), ("has_court_stay", has_stay),
        ):
            if value is not None and value != "":
                setattr(parcel, column, value)
        if sanctioned is not None and sanctioned + 0.01 < (parcel.disbursed_amount_inr or 0.0):
            raise RowError("sanctioned_amount_inr is below the amount already paid on this parcel.")

        if not parcel.geometry_valid:
            warnings.append("Self-intersecting or invalid polygon; needs GIS review.")
        elif (variance := _variance_pct(parcel.polygon_area_sqm, parcel.ror_area_sqm)) > AREA_TOLERANCE_PCT:
            warnings.append(f"Area variance {variance:.2f}% between polygon and RoR exceeds the 1% tolerance.")

        # A spelling to check; it does not hold the parcel back.
        village_note = self.villages.assign(parcel)

        if parcel.has_court_stay:
            parcel.state_status = "InjunctionImposed"
            warnings.append("Parcel is under a court stay.")
        elif warnings:
            parcel.state_status = "Quarantined"
        elif status:
            parcel.state_status = status
        elif parcel.state_status in ("Quarantined", "InjunctionImposed"):
            parcel.state_status = "Notified"  # the problem recorded earlier is resolved
        if village_note:
            warnings.append(village_note)
        parcel.data_origin = "BULK_IMPORT"
        parcel.is_synthetic = False
        self.db.flush()
        self.seen.add(parcel.id)
        return parcel, warnings


def _variance_pct(measured: float, recorded: float) -> float:
    return abs(measured - recorded) / recorded * 100.0


def _parse_owners(raw: str) -> List[Tuple[str, float]]:
    """Parses "Asha Devi:50;Ravi Kumar:50". Owners without shares hold equal parts."""
    parts = [p.strip() for p in raw.split(";") if p.strip()]
    owners = []
    for part in parts:
        name, sep, share = part.rpartition(":")
        if not sep:
            name, share = part, ""
        pct = _number(share, "Owner share")
        owners.append((name.strip(), 100.0 / len(parts) if pct is None else pct))
    if any(not name or not 0 < pct <= 100 for name, pct in owners):
        raise RowError("Each owner needs a name and a share between 0 and 100.")
    total = sum(pct for _, pct in owners)
    if abs(total - 100.0) > 0.5:
        raise RowError(f"Owner shares add up to {total:.2f}%, not 100%.")
    return owners


def import_ror_csv(
    db: Session,
    *,
    project: Project,
    filename: str,
    raw_bytes: bytes,
    actor: User,
    ip_address: Optional[str] = None,
) -> IngestionJob:
    """Imports RoR / Bhulekh / Bhoomi / Jamabandi CSV exports with co-owner share validation."""
    job = _new_job(db, "ROR_CSV", filename, raw_bytes, project.project_id, actor)
    writer = _ParcelWriter(db, project)

    def handle(row: Dict[str, Any]) -> List[str]:
        survey_no = _pick(row, "survey_number", "survey_no", "khasra_no", "khasra", "sy_no", "gat_no")
        if not survey_no:
            raise RowError("Missing survey_number / khasra_no.")
        ror_area = _number(_pick(row, "ror_area_sqm", "area_sqm", "area"), "RoR area")
        if ror_area is None:
            raise RowError("Missing ror_area_sqm.")
        geom = None
        raw_wkt = _pick(row, "boundary_wkt", "wkt")
        if raw_wkt:
            try:
                geom = _check_geometry(shapely_wkt.loads(raw_wkt))
            except ShapelyError:
                raise RowError("boundary_wkt is not valid WKT.")
        stay_text = _pick(row, "court_stay", "has_court_stay").lower()
        raw_owners = _pick(row, "owners", "owner_name", "landowner")
        owners = _parse_owners(raw_owners) if raw_owners else []

        parcel, warnings = writer.save(
            survey_number=survey_no,
            sub_division=_pick(row, "sub_division", "hissa"),
            parcel_code=_pick(row, "parcel_code"),
            ulpin=_pick(row, "ulpin", "bhu_aadhaar"),
            state=_pick(row, "state"),
            district=_pick(row, "district"),
            taluk=_pick(row, "taluk", "tehsil"),
            village=_pick(row, "village"),
            side=_pick(row, "carriageway_side", "side"),
            status=_pick(row, "state_status", "status"),
            ror_area=ror_area,
            declared_polygon_area=_number(_pick(row, "polygon_area_sqm", "cadastral_area_sqm"), "Polygon area"),
            chainage_start=_number(_pick(row, "chainage_start_km", "ch_start"), "chainage_start_km"),
            chainage_end=_number(_pick(row, "chainage_end_km", "ch_end"), "chainage_end_km"),
            sanctioned=_amount(_pick(row, "sanctioned_amount_inr"), "sanctioned_amount_inr"),
            has_stay=stay_text in ("1", "true", "yes", "y") if stay_text else None,
            geom=geom,
        )
        if _amount(_pick(row, "disbursed_amount_inr"), "disbursed_amount_inr"):
            warnings.append("disbursed_amount_inr was ignored: paid amounts come only from the PFMS import.")
        if owners:
            db.query(ParcelOwner).filter(ParcelOwner.parcel_id == parcel.id).delete()
            for name, share in owners:
                db.add(
                    ParcelOwner(
                        parcel_id=parcel.id,
                        owner_name=name,
                        share_percent=round(share, 4),
                        tenure_type=_pick(row, "tenure_type", default="Patta"),
                        id_ref_masked=mask_identifier(_pick(row, "id_ref") or None),
                        bank_account_masked=mask_identifier(_pick(row, "bank_account") or None),
                        # An uploaded file is not a check against the state's land record system.
                        verified_against_ror=False,
                    )
                )
        return warnings

    try:
        counts = _run_rows(db, _csv_rows(raw_bytes), handle)
    except (UnicodeDecodeError, csv.Error) as exc:
        return _finish_job(db, job, 0, 0, 0, 1, [{"error": f"Unreadable CSV (save it as UTF-8): {exc}"}], actor, ip_address)
    return _finish_job(db, job, *counts, actor, ip_address)


def import_geojson(
    db: Session,
    *,
    project: Project,
    filename: str,
    raw_bytes: bytes,
    actor: User,
    ip_address: Optional[str] = None,
) -> IngestionJob:
    """Imports GeoJSON FeatureCollection with strict Shapely geometry validity checks."""
    job = _new_job(db, "GEOJSON", filename, raw_bytes, project.project_id, actor)
    try:
        data = json.loads(raw_bytes.decode("utf-8-sig"))
    except ValueError as exc:
        return _finish_job(db, job, 1, 0, 0, 1, [{"error": f"Invalid JSON: {exc}"}], actor, ip_address)

    kind = data.get("type") if isinstance(data, dict) else None
    features = data.get("features") if kind == "FeatureCollection" else [data] if kind == "Feature" else []
    if not isinstance(features, list) or not features:
        return _finish_job(db, job, 0, 0, 0, 1, [{"error": "GeoJSON contains no Feature entries."}], actor, ip_address)
    writer = _ParcelWriter(db, project)

    def handle(feat: Any) -> List[str]:
        if not isinstance(feat, dict) or not feat.get("geometry"):
            raise RowError("Missing geometry object.")
        props = feat.get("properties") or {}
        survey_no = _pick(props, "survey_number", "survey_no", "khasra_no", "khasra")
        if not survey_no:
            raise RowError("Missing survey_number property.")
        try:
            geom = shape(feat["geometry"])
        except Exception as exc:  # shapely raises many types for malformed input
            raise RowError(f"Unparseable geometry: {exc}")
        _, warnings = writer.save(
            survey_number=survey_no,
            sub_division=_pick(props, "sub_division", "hissa"),
            parcel_code=_pick(props, "parcel_code"),
            ulpin=_pick(props, "ulpin", "bhu_aadhaar"),
            state=_pick(props, "state"),
            district=_pick(props, "district"),
            taluk=_pick(props, "taluk", "tehsil"),
            village=_pick(props, "village"),
            status=_pick(props, "state_status"),
            ror_area=_number(_pick(props, "ror_area_sqm"), "ror_area_sqm"),
            declared_polygon_area=_number(_pick(props, "area_sqm", "polygon_area_sqm"), "area_sqm"),
            chainage_start=_number(_pick(props, "chainage_start_km"), "chainage_start_km"),
            chainage_end=_number(_pick(props, "chainage_end_km"), "chainage_end_km"),
            geom=_check_geometry(geom),
        )
        return warnings

    rows = (({"feature": idx}, feat) for idx, feat in enumerate(features, start=1))
    return _finish_job(db, job, *_run_rows(db, rows, handle), actor, ip_address)


def _local_name(element: ET.Element) -> str:
    return element.tag.rsplit("}", 1)[-1]


def _kml_ring(boundary: ET.Element) -> List[Tuple[float, float]]:
    coords = next((c.text for c in boundary.iter() if _local_name(c) == "coordinates" and c.text), "")
    try:
        points = [(float(x), float(y)) for x, y, *_ in (token.split(",") for token in coords.split())]
    except ValueError:
        raise RowError("Unreadable KML coordinates.")
    if len(points) < 3:
        raise RowError("Polygon requires at least 3 coordinate vertices.")
    return points


def _kml_polygon(element: ET.Element) -> Polygon:
    outer = None
    holes = []
    for child in element:
        if _local_name(child) == "outerBoundaryIs":
            outer = _kml_ring(child)
        elif _local_name(child) == "innerBoundaryIs":
            holes.append(_kml_ring(child))
    if outer is None:
        raise RowError("Polygon has no outer boundary.")
    return Polygon(outer, holes)


def import_kml(
    db: Session,
    *,
    project: Project,
    filename: str,
    raw_bytes: bytes,
    actor: User,
    ip_address: Optional[str] = None,
) -> IngestionJob:
    """Imports KML Placemark polygons. The Placemark name is the survey number."""
    job = _new_job(db, "KML", filename, raw_bytes, project.project_id, actor)
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        return _finish_job(db, job, 1, 0, 0, 1, [{"error": "KML must be UTF-8."}], actor, ip_address)
    # Block XXE / DTD entity expansion attacks
    if "<!DOCTYPE" in text.upper() or "<!ENTITY" in text.upper():
        return _finish_job(db, job, 1, 0, 0, 1, [{"error": "DTD/ENTITY declarations are blocked in KML uploads."}], actor, ip_address)
    try:
        root = ET.fromstring(text)
    except (ET.ParseError, ValueError) as exc:
        return _finish_job(db, job, 1, 0, 0, 1, [{"error": f"Invalid KML XML: {exc}"}], actor, ip_address)

    placemarks = [el for el in root.iter() if _local_name(el) == "Placemark"]
    if not placemarks:
        return _finish_job(db, job, 0, 0, 0, 1, [{"error": "No Placemark entries found in KML."}], actor, ip_address)
    writer = _ParcelWriter(db, project)

    def name_of(placemark: ET.Element) -> str:
        return next(((c.text or "").strip() for c in placemark if _local_name(c) == "name"), "")

    def handle(placemark: ET.Element) -> List[str]:
        name = name_of(placemark)
        if not name:
            raise RowError("Placemark has no name, so it cannot be matched to a survey number.")
        polygons = [_kml_polygon(el) for el in placemark.iter() if _local_name(el) == "Polygon"]
        if not polygons:
            raise RowError("Placemark has no Polygon (lines and points are not land parcels).")
        geom = polygons[0] if len(polygons) == 1 else MultiPolygon(polygons)
        _, warnings = writer.save(survey_number=name, geom=_check_geometry(geom))
        return warnings

    rows = (({"placemark": name_of(pm) or f"#{idx}"}, pm) for idx, pm in enumerate(placemarks, start=1))
    return _finish_job(db, job, *_run_rows(db, rows, handle), actor, ip_address)


def import_pfms_csv(
    db: Session,
    *,
    project: Project,
    filename: str,
    raw_bytes: bytes,
    actor: User,
    ip_address: Optional[str] = None,
) -> IngestionJob:
    """Reconciles PFMS payment advice against the project's parcels.

    Each row is one mandate. A parcel's paid amount is the sum of its SETTLED mandates and can
    never exceed its sanctioned amount. A parcel with no sanctioned amount yet takes it from
    the mandates in the file.
    """
    job = _new_job(db, "PFMS_CSV", filename, raw_bytes, project.project_id, actor)
    unsanctioned: Dict[int, bool] = {}

    def find_parcel(row: Dict[str, Any]) -> Parcel:
        code = _pick(row, "parcel_code")
        survey = _pick(row, "survey_number", "survey_no")
        if not code and not survey:
            raise RowError("mandate_id and parcel_code/survey_number are required.")
        q = db.query(Parcel).filter(Parcel.project_id == project.project_id)
        if code:
            matches = q.filter(Parcel.parcel_code == code).all()
        else:
            q = q.filter(Parcel.survey_number == survey)
            sub_division = _pick(row, "sub_division", "hissa")
            matches = (q.filter(Parcel.sub_division == sub_division) if sub_division else q).limit(2).all()
        if not matches:
            raise RowQuarantined(f"No matching parcel '{code or survey}' in project.")
        if len(matches) > 1:
            raise RowQuarantined(f"Survey '{survey}' matches several parcels. Add a parcel_code column.")
        # Row lock: simultaneous imports must not both pass the overpayment check.
        return db.query(Parcel).filter(Parcel.id == matches[0].id).populate_existing().with_for_update().one()

    def handle(row: Dict[str, Any]) -> List[str]:
        mandate_id = _pick(row, "mandate_id", "batch_id", "payment_id")
        if not mandate_id:
            raise RowError("mandate_id and parcel_code/survey_number are required.")
        parcel = find_parcel(row)
        payment = db.query(Payment).filter(Payment.mandate_id == mandate_id).first()
        if payment and payment.parcel_id != parcel.id:
            raise RowError("mandate_id is already recorded against a different parcel.")

        paid = _amount(_pick(row, "disbursed_amount_inr", "amount_inr", "amount"), "disbursed_amount_inr") or 0.0
        sanctioned = _amount(_pick(row, "sanctioned_amount_inr", "sanctioned"), "sanctioned_amount_inr")
        if sanctioned is None:
            sanctioned = payment.sanctioned_amount_inr if payment else paid
        utr = _pick(row, "utr", "utr_number") or (payment.utr_number if payment else None)
        status = _pick(row, "status").upper() or ("SETTLED" if paid > 0 and utr else "PENDING")
        if status not in PAYMENT_STATUSES:
            raise RowError(f"Unknown payment status '{status}'.")
        if status == "SETTLED" and not (utr and paid > 0):
            raise RowError("A SETTLED payment needs a UTR and an amount greater than 0.")
        if paid > sanctioned + 0.01:
            raise RowQuarantined("Paid amount is higher than the mandate's sanctioned amount.")

        others = [p for p in db.query(Payment).filter(Payment.parcel_id == parcel.id).all() if p.mandate_id != mandate_id]
        settled_total = sum(p.disbursed_amount_inr for p in others if p.status == "SETTLED")
        settled_total += paid if status == "SETTLED" else 0.0
        if unsanctioned.setdefault(parcel.id, parcel.sanctioned_amount_inr <= 0):
            parcel.sanctioned_amount_inr = sum(p.sanctioned_amount_inr for p in others if p.status != "FAILED") + (
                sanctioned if status != "FAILED" else 0.0
            )
        if settled_total > parcel.sanctioned_amount_inr + 0.01:
            raise RowQuarantined(
                f"Payments would total INR {settled_total:,.2f}, above the parcel's sanctioned INR {parcel.sanctioned_amount_inr:,.2f}."
            )

        if payment is None:
            payment = Payment(mandate_id=mandate_id, project_id=project.project_id, parcel_id=parcel.id)
            db.add(payment)
        if status == "SETTLED" and payment.status != "SETTLED":
            payment.settled_at = datetime.now(timezone.utc)
        elif status != "SETTLED":
            payment.settled_at = None
        payment.owner_name = _pick(row, "owner_name", "beneficiary_name") or payment.owner_name or ""
        payment.sanctioned_amount_inr = sanctioned
        payment.disbursed_amount_inr = paid
        payment.utr_number = utr
        payment.utr_masked = mask_identifier(utr)
        payment.status = status
        payment.failure_reason = _pick(row, "failure_reason") or None
        payment.source_job_id = job.id
        parcel.disbursed_amount_inr = settled_total
        return []

    try:
        counts = _run_rows(db, _csv_rows(raw_bytes), handle)
    except (UnicodeDecodeError, csv.Error) as exc:
        return _finish_job(db, job, 0, 0, 0, 1, [{"error": f"Unreadable CSV (save it as UTF-8): {exc}"}], actor, ip_address)
    return _finish_job(db, job, *counts, actor, ip_address)
