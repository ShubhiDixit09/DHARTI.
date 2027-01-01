"""Official state, district and village codes from the Local Government Directory (lgdirectory.gov.in).

An administrator uploads the directory's lists as CSV. Once the district list is loaded, a proposal must
name a state and district that exist, and its project carries their codes. Village lists are loaded
for the districts that need them, and give each parcel its village code.
"""

from __future__ import annotations

import csv
import io
from typing import Callable, Dict, List, Optional, Set, Tuple, TypeVar

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from sqlalchemy import func, insert
from sqlalchemy.orm import Session

from backend.audit import append_audit_event
from backend.db.models import LgdDistrict, LgdVillage, Parcel, Project, User
from backend.db.session import get_db
from backend.security import client_ip, require_roles

router = APIRouter(prefix="/api/places", tags=["places"])

MAX_FILE_BYTES = 30_000_000
T = TypeVar("T")

# The directory's own headings and those of the copies on open data portals.
DISTRICT_HEADINGS = {
    "state_code": ("state_code", "state_lgd_code", "lgd_state_code"),
    "state_name": ("state_name", "state_name_in_english"),
    "district_code": ("district_code", "district_lgd_code", "lgd_district_code"),
    "district_name": ("district_name", "district_name_in_english"),
}
VILLAGE_HEADINGS = {
    "district_code": DISTRICT_HEADINGS["district_code"],
    "subdistrict_code": ("sub_district_code", "subdistrict_code", "sub_district_lgd_code", "subdistrict_lgd_code"),
    "subdistrict_name": ("sub_district_name", "subdistrict_name", "sub_district_name_in_english", "subdistrict_name_in_english"),
    "village_code": ("village_code", "village_lgd_code", "lgd_village_code"),
    "village_name": ("village_name", "village_name_in_english"),
}


def _heading(text: str) -> str:
    words = "".join(c if c.isalnum() else " " for c in text.lower()).split()
    return "_".join(words)


def _key(text: str) -> str:
    return " ".join(text.lower().split())


def _read_rows(file: UploadFile, headings: Dict[str, Tuple[str, ...]], convert: Callable[[Dict[str, str]], T]) -> List[T]:
    """Every row, or an error that names the first bad one. Title lines above the headings are skipped."""
    raw = file.file.read(MAX_FILE_BYTES + 1)
    if len(raw) > MAX_FILE_BYTES:
        raise HTTPException(status_code=413, detail="The file is over 30 MB. Upload one state or district at a time.")
    try:
        lines = csv.reader(io.StringIO(raw.decode("utf-8-sig")))
        columns: Dict[str, int] = {}
        best: List[str] = list(headings)
        for cells in lines:
            present = {_heading(cell): i for i, cell in enumerate(cells)}
            columns = {f: present[n] for f, names in headings.items() for n in reversed(names) if n in present}
            missing = [f for f in headings if f not in columns]
            if not missing:
                break
            best = min(best, missing, key=len)
            if lines.line_num >= 20:
                break
        if len(columns) < len(headings):
            raise HTTPException(status_code=422, detail=f"The file has no {', '.join(best)} column. Nothing was saved.")
        out: List[T] = []
        for cells in lines:
            if not any(cell.strip() for cell in cells):
                continue
            try:
                row = {f: " ".join(cells[i].split()) for f, i in columns.items()}
                if not all(row.values()):
                    raise ValueError
                out.append(convert(row))
            except (IndexError, ValueError):
                raise HTTPException(status_code=422, detail=f"Row {lines.line_num} is incomplete. Nothing was saved.")
    except (UnicodeDecodeError, csv.Error):
        raise HTTPException(status_code=422, detail="Save the file as CSV (UTF-8) and upload it again.")
    if not out:
        raise HTTPException(status_code=422, detail="The file has no rows.")
    return out


def _same(column, value: str):
    return func.lower(column) == " ".join(value.lower().split())


def find_district(db: Session, state: str, district: str) -> Optional[LgdDistrict]:
    """The directory entry, or None while no directory is loaded. Raises when the place does not exist."""
    found = db.query(LgdDistrict).filter(_same(LgdDistrict.state_name, state), _same(LgdDistrict.district_name, district)).first()
    if found or not db.query(LgdDistrict.district_code).first():
        return found
    raise HTTPException(
        status_code=422, detail=f"'{district}, {state}' is not in the Local Government Directory. Check the spelling."
    )


@router.get("/districts")
def list_districts(state: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(LgdDistrict)
    if state:
        q = q.filter(_same(LgdDistrict.state_name, state))
    rows = q.order_by(LgdDistrict.state_name, LgdDistrict.district_name).all()
    return {
        "districts": [
            {"state_code": r.state_code, "state_name": r.state_name, "district_code": r.district_code, "district_name": r.district_name}
            for r in rows
        ]
    }


@router.post("/districts/import", status_code=201)
def import_districts(
    request: Request,
    file: UploadFile = File(...),
    user: User = Depends(require_roles(("ADMIN", "MINISTRY_DOLR"))),
    db: Session = Depends(get_db),
):
    """All rows or none: a half-loaded directory would refuse valid districts."""
    places: Dict[int, Tuple[int, str, str]] = dict(
        _read_rows(
            file,
            DISTRICT_HEADINGS,
            lambda r: (int(r["district_code"]), (int(r["state_code"]), r["state_name"], r["district_name"])),
        )
    )

    db.query(LgdDistrict).delete()
    db.add_all(
        LgdDistrict(district_code=code, state_code=sc, state_name=state, district_name=district)
        for code, (sc, state, district) in places.items()
    )
    db.flush()
    matched = 0
    codes = {(_key(state), _key(district)): (sc, code) for code, (sc, state, district) in places.items()}
    for project in db.query(Project):
        found = codes.get((_key(project.state), _key(project.district)))
        project.state_lgd_code, project.district_lgd_code = found or (None, None)
        matched += bool(found)
    append_audit_event(
        db,
        actor_user_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
        action="LGD_DIRECTORY_IMPORTED",
        entity_type="LGD",
        entity_id="DISTRICTS",
        ip_address=client_ip(request),
        details={"districts": len(places)},
    )
    db.commit()
    return {"districts": len(places), "projects_matched": matched, "projects_unmatched": db.query(Project).count() - matched}


# ---------------------------------------------------------------------------
# Villages
# ---------------------------------------------------------------------------

class VillageFinder:
    """Village codes for parcels. Loads each district's list once."""

    def __init__(self, db: Session):
        self.db = db
        self._districts: Dict[Tuple[str, str], Optional[int]] = {}
        self._villages: Dict[int, Dict[Tuple[str, str], Set[int]]] = {}

    def _list(self, state: str, district: str) -> Dict[Tuple[str, str], Set[int]]:
        place = (_key(state), _key(district))
        if place not in self._districts:
            self._districts[place] = (
                self.db.query(LgdDistrict.district_code)
                .filter(_same(LgdDistrict.state_name, state), _same(LgdDistrict.district_name, district))
                .scalar()
            )
        code = self._districts[place]
        if code is None:
            return {}
        if code not in self._villages:
            # Each village is listed under its sub-district and under "" for parcels that name none.
            found: Dict[Tuple[str, str], Set[int]] = {}
            for v in self.db.query(LgdVillage).filter(LgdVillage.district_code == code):
                for taluk in (_key(v.subdistrict_name), ""):
                    found.setdefault((taluk, _key(v.village_name)), set()).add(v.village_code)
            self._villages[code] = found
        return self._villages[code]

    def assign(self, parcel: Parcel) -> Optional[str]:
        """Sets the parcel's code, or returns why it has none. Two villages of one name are never guessed between."""
        villages = self._list(parcel.state, parcel.district)
        parcel.village_lgd_code = None
        if not villages or not parcel.village:
            return None
        codes = villages.get((_key(parcel.taluk), _key(parcel.village)), set())
        if len(codes) == 1:
            parcel.village_lgd_code = next(iter(codes))
            return None
        where = f"'{parcel.village}' in '{parcel.taluk or parcel.district}'"
        if codes:
            return f"The Local Government Directory has more than one village {where}, so no village code was set."
        return f"The Local Government Directory has no village {where}. Check the spelling."


@router.get("/villages")
def list_villages(district_code: int, db: Session = Depends(get_db)):
    rows = (
        db.query(LgdVillage)
        .filter(LgdVillage.district_code == district_code)
        .order_by(LgdVillage.subdistrict_name, LgdVillage.village_name)
        .all()
    )
    return {
        "villages": [
            {
                "village_code": r.village_code,
                "village_name": r.village_name,
                "subdistrict_code": r.subdistrict_code,
                "subdistrict_name": r.subdistrict_name,
            }
            for r in rows
        ]
    }


@router.post("/villages/import", status_code=201)
def import_villages(
    request: Request,
    file: UploadFile = File(...),
    user: User = Depends(require_roles(("ADMIN", "MINISTRY_DOLR"))),
    db: Session = Depends(get_db),
):
    """Replaces the villages of every district in the file and leaves other districts alone."""
    villages = {
        r["village_code"]: r
        for r in _read_rows(
            file, VILLAGE_HEADINGS, lambda r: {k: int(v) if k.endswith("_code") else v for k, v in r.items()}
        )
    }
    districts = {r["district_code"] for r in villages.values()}
    known = {d.district_code: d for d in db.query(LgdDistrict)}
    unknown = sorted(districts - known.keys())
    if unknown:
        raise HTTPException(
            status_code=422,
            detail=f"District code {unknown[0]} is not in the district list. Upload the current district list first.",
        )
    db.query(LgdVillage).filter(LgdVillage.district_code.in_(districts)).delete()
    # A village that moved to another district would otherwise clash with its old row.
    codes = list(villages)
    for start in range(0, len(codes), 1000):
        db.query(LgdVillage).filter(LgdVillage.village_code.in_(codes[start:start + 1000])).delete()
    db.execute(insert(LgdVillage), list(villages.values()))

    finder = VillageFinder(db)
    matched = unmatched = 0
    for code in districts:
        place = known[code]
        for parcel in db.query(Parcel).filter(_same(Parcel.state, place.state_name), _same(Parcel.district, place.district_name)):
            finder.assign(parcel)
            matched += parcel.village_lgd_code is not None
            unmatched += parcel.village_lgd_code is None
    append_audit_event(
        db,
        actor_user_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
        action="LGD_DIRECTORY_IMPORTED",
        entity_type="LGD",
        entity_id="VILLAGES",
        ip_address=client_ip(request),
        details={"villages": len(villages), "districts": len(districts)},
    )
    db.commit()
    return {"villages": len(villages), "districts": len(districts), "parcels_matched": matched, "parcels_unmatched": unmatched}
