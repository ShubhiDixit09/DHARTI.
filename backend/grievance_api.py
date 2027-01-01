"""Grievances from landowners.

Anyone can file one and follow it with the reference and the phone number it was filed with.
It asks the district for help. It is not a statutory objection, so it does not hold up a stage.
"""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from backend.audit import append_audit_event
from backend.db.models import CitizenGrievance, NotificationQueue, Parcel, Project, User
from backend.db.session import get_db
from backend.lifecycle import IST, as_utc
from backend.lifecycle_api import authorized_project
from backend.security import client_ip, jurisdiction_clause, rate_limiter, require_roles

router = APIRouter(prefix="/api/grievances", tags=["grievances"])

REPLY_DAYS = 15  # the department's own target, not a date set by an Act
GRIEVANCE_OFFICERS = ("CALA", "DISTRICT_COLLECTOR", "REHAB_OFFICER", "STATE_REVENUE", "MINISTRY_DOLR")


def normalize_phone(value: str) -> str:
    digits = "".join(c for c in value if c.isdigit())
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) != 10 or digits[0] not in "6789":
        raise ValueError("Enter a 10-digit Indian mobile number.")
    return digits


class GrievanceRequest(BaseModel):
    project_id: str = Field(min_length=3, max_length=64)
    survey_number: Optional[str] = Field(default=None, max_length=64)
    applicant_name: str = Field(min_length=2, max_length=255)
    phone: str = Field(max_length=20)
    category: str = Field(min_length=3, max_length=128)
    description: str = Field(min_length=10, max_length=4000)

    _check_phone = field_validator("phone")(normalize_phone)


class TrackRequest(BaseModel):
    grievance_ref: str = Field(max_length=32)
    phone: str = Field(max_length=20)

    _check_phone = field_validator("phone")(normalize_phone)


class ReplyRequest(BaseModel):
    reply: str = Field(min_length=10, max_length=4000)
    status: Literal["IN_PROGRESS", "RESOLVED"]


def _day(value: datetime) -> str:
    return str(as_utc(value).astimezone(IST).date())


def _public(g: CitizenGrievance) -> Dict[str, Any]:
    return {
        "grievance_ref": g.grievance_ref,
        "project_id": g.project_id,
        "survey_number": g.survey_number,
        "category": g.category,
        "status": g.status,
        "filed_on": _day(g.filed_at),
        "reply_due_on": _day(g.due_at),
        "reply": g.reply,
        "replied_on": _day(g.replied_at) if g.replied_at else None,
    }


def _limit(request: Request, action: str, per_minute: int) -> None:
    if not rate_limiter.allow(f"{client_ip(request) or 'unknown'}:{action}", limit=per_minute):
        raise HTTPException(status_code=429, detail="Too many requests. Try again in a minute.")


@router.post("", status_code=201)
def file_grievance(payload: GrievanceRequest, request: Request, db: Session = Depends(get_db)):
    _limit(request, "grievance", 5)
    if not db.get(Project, payload.project_id):
        raise HTTPException(status_code=404, detail="Project not found.")
    survey = (payload.survey_number or "").strip() or None
    matches = (
        db.query(Parcel.id).filter(Parcel.project_id == payload.project_id, Parcel.survey_number == survey).limit(2).all()
        if survey
        else []
    )
    now = datetime.now(timezone.utc)
    item = CitizenGrievance(
        grievance_ref=f"GRV-{now.astimezone(IST).year}-{secrets.token_hex(4).upper()}",
        project_id=payload.project_id,
        parcel_id=matches[0].id if len(matches) == 1 else None,
        survey_number=survey,
        applicant_name=payload.applicant_name.strip(),
        phone=payload.phone,
        category=payload.category.strip(),
        description=payload.description.strip(),
        status="OPEN",
        filed_at=now,
        due_at=now + timedelta(days=REPLY_DAYS),
    )
    db.add(item)
    append_audit_event(
        db,
        actor_email="citizen",
        actor_role="CITIZEN",
        action="GRIEVANCE_FILED",
        entity_type="GRIEVANCE",
        entity_id=item.grievance_ref,
        ip_address=client_ip(request),
        details={"project_id": item.project_id, "category": item.category},
    )
    db.commit()
    return _public(item)


@router.post("/track")
def track_grievance(payload: TrackRequest, request: Request, db: Session = Depends(get_db)):
    _limit(request, "grievance-track", 20)
    item = (
        db.query(CitizenGrievance)
        .filter(
            CitizenGrievance.grievance_ref == payload.grievance_ref.strip().upper(),
            CitizenGrievance.phone == payload.phone,
        )
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="No grievance matches this reference and phone number.")
    return _public(item)


@router.get("")
def list_grievances(
    project_id: Optional[str] = None,
    status: Optional[str] = None,
    user: User = Depends(require_roles(GRIEVANCE_OFFICERS + ("AUDITOR_CAG", "ADMIN"))),
    db: Session = Depends(get_db),
):
    q = (
        db.query(CitizenGrievance)
        .join(Project, Project.project_id == CitizenGrievance.project_id)
        .filter(jurisdiction_clause(user, state=Project.state, district=Project.district, project_id=Project.project_id))
    )
    if project_id:
        q = q.filter(CitizenGrievance.project_id == project_id)
    if status:
        q = q.filter(CitizenGrievance.status == status.upper())
    rows = q.order_by(CitizenGrievance.filed_at.desc()).limit(200).all()
    return {
        "grievances": [
            {**_public(g), "applicant_name": g.applicant_name, "phone": g.phone, "description": g.description}
            for g in rows
        ]
    }


@router.post("/{grievance_ref}/reply")
def reply_to_grievance(
    grievance_ref: str,
    payload: ReplyRequest,
    request: Request,
    user: User = Depends(require_roles(GRIEVANCE_OFFICERS)),
    db: Session = Depends(get_db),
):
    item = (
        db.query(CitizenGrievance).filter(CitizenGrievance.grievance_ref == grievance_ref).with_for_update().first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Grievance not found.")
    authorized_project(db, user, item.project_id)
    if item.status == "RESOLVED":
        raise HTTPException(status_code=409, detail="This grievance is already resolved.")
    now = datetime.now(timezone.utc)
    item.reply = payload.reply.strip()
    item.status = payload.status
    item.replied_at = now
    db.add(
        NotificationQueue(
            channel="SMS_DLT",
            recipient=item.phone,
            subject=f"Grievance {item.grievance_ref}",
            body=f"DHARTI: your grievance {item.grievance_ref} has a reply. Track it on the Kisan Seva portal.",
            status="QUEUED",
            next_retry_at=now,
        )
    )
    append_audit_event(
        db,
        actor_user_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
        action="GRIEVANCE_REPLIED",
        entity_type="GRIEVANCE",
        entity_id=item.grievance_ref,
        ip_address=client_ip(request),
        details={"status": item.status},
    )
    db.commit()
    return _public(item)
