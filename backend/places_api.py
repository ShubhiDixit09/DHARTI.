"""Official state and district codes from the Local Government Directory (lgdirectory.gov.in).

An administrator uploads the directory's district list as CSV. From then on a proposal must name a
state and district that exist, and its project carries their codes.
"""

from __future__ import annotations

import csv
import io
from typing import Dict, Optional, Tuple

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.audit import append_audit_event
from backend.db.models import LgdDistrict, Project, User
from backend.db.session import get_db
from backend.security import client_ip, require_roles

router = APIRouter(prefix="/api/places", tags=["places"])

# The directory's own headings and those of the copies on open data portals.
HEADINGS = {
    "state_code": ("state_code", "state_lgd_code", "lgd_state_code"),
    "state_name": ("state_name", "state_name_in_english"),
    "district_code": ("district_code", "district_lgd_code", "lgd_district_code"),
    "district_name": ("district_name", "district_name_in_english"),
}


def _heading(text: str) -> str:
    words = "".join(c if c.isalnum() else " " for c in text.lower()).split()
    return "_".join(words)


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
    try:
        reader = csv.DictReader(io.StringIO(file.file.read(5_000_000).decode("utf-8-sig")))
    except UnicodeDecodeError:
        raise HTTPException(status_code=422, detail="Save the file as CSV (UTF-8) and upload it again.")
    present = {_heading(h): h for h in reader.fieldnames or []}
    columns: Dict[str, str] = {}
    for field, names in HEADINGS.items():
        match = next((present[n] for n in names if n in present), None)
        if not match:
            raise HTTPException(status_code=422, detail=f"The file has no '{field}' column.")
        columns[field] = match

    places: Dict[int, Tuple[int, str, str]] = {}
    for line, row in enumerate(reader, start=2):
        try:
            code, state_code = int(row[columns["district_code"]]), int(row[columns["state_code"]])
            state, district = (" ".join(row[columns[f]].split()) for f in ("state_name", "district_name"))
        except (TypeError, ValueError, AttributeError):
            raise HTTPException(status_code=422, detail=f"Row {line} is incomplete. Nothing was saved.")
        if not state or not district:
            raise HTTPException(status_code=422, detail=f"Row {line} is incomplete. Nothing was saved.")
        places[code] = (state_code, state, district)
    if not places:
        raise HTTPException(status_code=422, detail="The file has no districts.")

    db.query(LgdDistrict).delete()
    db.add_all(
        LgdDistrict(district_code=code, state_code=sc, state_name=state, district_name=district)
        for code, (sc, state, district) in places.items()
    )
    db.flush()
    matched = 0
    codes = {(state.lower(), district.lower()): (sc, code) for code, (sc, state, district) in places.items()}
    for project in db.query(Project):
        found = codes.get((" ".join(project.state.lower().split()), " ".join(project.district.lower().split())))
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
