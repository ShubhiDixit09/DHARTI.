"""Endpoints that record the facts of an acquisition: notices, objections, awards, stays,
affected families and possession. The rules themselves are in backend/lifecycle.py."""

from __future__ import annotations

import math
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Literal, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.audit import append_audit_event
from backend.db.models import (
    Award,
    CourtStay,
    Document,
    Household,
    ObjectionGrievance,
    Parcel,
    Payment,
    PossessionRecord,
    Project,
    Proposal,
    RnREntitlement,
    StatutoryNotification,
    User,
)
from backend.db.session import get_db
from backend.forecast import RISK_ORDER, forecast, stage_durations
from backend.lifecycle import (
    ACT_RULES,
    IST,
    active_award,
    add_months,
    as_utc,
    is_paid,
    latest_notification,
    legal_deadline,
    refresh_deadline,
    settled_status,
    stage_blockers,
)
from backend.security import PERSONAL_DATA_ROLES, client_ip, enforce_jurisdiction, get_current_user, jurisdiction_clause, require_roles
from backend.workflow import StageSpec, find_stage_index, get_stages
from scripts.cxx_engine import cxx_bridge

router = APIRouter(prefix="/api", tags=["lifecycle"])

CASE_OFFICERS = ("CALA", "DISTRICT_COLLECTOR", "STATE_REVENUE", "MINISTRY_DOLR")
FAMILY_OFFICERS = ("REHAB_OFFICER", "CALA", "DISTRICT_COLLECTOR")
Ref = Field(min_length=3, max_length=128)
OptionalRef = Field(default=None, min_length=3, max_length=128)
Rupees = Field(ge=0, allow_inf_nan=False)


# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------

def authorized_project(db: Session, user: User, project_id: str) -> Project:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail=f"Project '{project_id}' not found.")
    enforce_jurisdiction(user, state=project.state, district=project.district, project_id=project.project_id)
    return project


def _conflict(detail: str) -> HTTPException:
    return HTTPException(status_code=409, detail=detail)


def _start_of_day(day: date, label: str) -> datetime:
    """Legal dates are Indian calendar days, and a record can't be dated in the future."""
    if day > datetime.now(IST).date():
        raise HTTPException(status_code=422, detail=f"{label} cannot be in the future.")
    # Stored in UTC because SQLite drops the offset.
    return datetime(day.year, day.month, day.day, tzinfo=IST).astimezone(timezone.utc)


def _document_id(db: Session, project: Project, doc_uid: Optional[str]) -> Optional[int]:
    if not doc_uid:
        return None
    doc = db.query(Document).filter(Document.doc_uid == doc_uid, Document.project_id == project.project_id).first()
    if not doc:
        raise HTTPException(status_code=422, detail="document_uid does not belong to this project.")
    return doc.id


def _parcel(db: Session, project: Project, parcel_code: str) -> Parcel:
    parcel = (
        db.query(Parcel)
        .filter(Parcel.project_id == project.project_id, Parcel.parcel_code == parcel_code)
        .populate_existing()
        .with_for_update()
        .first()
    )
    if not parcel:
        raise HTTPException(status_code=404, detail=f"Parcel '{parcel_code}' not found in this project.")
    return parcel


class _Case:
    """A project's open proposal, locked so that records and approvals cannot overlap."""

    def __init__(self, db: Session, user: User, project_id: str):
        self.project = authorized_project(db, user, project_id)
        proposal = (
            db.query(Proposal)
            .filter(Proposal.project_id == project_id, Proposal.status.notin_(("REJECTED", "CLOSED")))
            .order_by(Proposal.id.desc())
            .populate_existing()
            .with_for_update()
            .first()
        )
        if not proposal:
            raise _conflict("This project has no open acquisition proposal.")
        self.user = user
        self.proposal: Proposal = proposal
        self.stages = get_stages(proposal.statutory_act)
        self.index = find_stage_index(self.stages, proposal.current_stage)
        self.rules = ACT_RULES[proposal.statutory_act]

    def require(self, kind: str, *, first: Optional[str] = None, last: Optional[str] = None) -> StageSpec:
        """Checks the officer's role for `kind` and that the case is between two stages."""
        positions = {s.kind: i for i, s in enumerate(self.stages)}
        if kind not in positions:
            raise _conflict(f"{self.proposal.statutory_act} has no {kind.lower()} step.")
        stage = self.stages[positions[kind]]
        if self.user.role not in stage.allowed_roles:
            raise HTTPException(
                status_code=403, detail=f"Only these roles can record this: {', '.join(stage.allowed_roles)}."
            )
        begin, end = positions[first or kind], positions[last] if last else len(self.stages) - 1
        if not begin <= self.index <= end:
            raise _conflict(f"Not possible at stage '{self.stages[self.index].label}'.")
        return stage


def _save(
    db: Session, request: Request, user: User, action: str, entity_type: str, entity_id: str, details: Dict[str, Any]
) -> None:
    try:
        db.flush()
        append_audit_event(
            db,
            actor_user_id=user.id,
            actor_email=user.email,
            actor_role=user.role,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            ip_address=client_ip(request),
            details=details,
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise _conflict("A record with this reference already exists.")


# ---------------------------------------------------------------------------
# Notifications
# ---------------------------------------------------------------------------

class NotificationRequest(BaseModel):
    kind: Literal["SIA", "PRELIMINARY", "DECLARATION"]
    notification_ref: str = Ref
    title: str = Field(min_length=3, max_length=255)
    published_on: date
    extension_order_ref: Optional[str] = OptionalRef
    document_uid: Optional[str] = None


@router.post("/projects/{project_id}/notifications", status_code=201)
def record_notification(
    project_id: str,
    payload: NotificationRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    case = _Case(db, user, project_id)
    stage = case.require(payload.kind, last=payload.kind)
    if latest_notification(db, project_id, payload.kind):
        raise _conflict("This notification is already recorded.")
    published = _start_of_day(payload.published_on, "published_on")
    parcels = db.query(Parcel).filter(Parcel.project_id == project_id, Parcel.state_status != "Excluded").all()

    objection_deadline = None
    if payload.kind == "PRELIMINARY":
        if not parcels:
            raise _conflict("No parcels are recorded. Import the land records first.")
        # The period runs to the end of its last day.
        objection_deadline = published + timedelta(days=case.rules.objection_days + 1, seconds=-1)
    elif payload.kind == "DECLARATION":
        prelim = latest_notification(db, project_id, "PRELIMINARY")
        if not prelim:
            raise _conflict("No preliminary notification is recorded.")
        if prelim.objection_deadline_at and published <= as_utc(prelim.objection_deadline_at):
            raise _conflict("The declaration cannot be published before the objection period ends.")
        limit = legal_deadline(db, project_id, case.proposal.statutory_act, "DECLARATION", datetime.now(timezone.utc))
        if limit and published > limit:
            day = limit.astimezone(IST).date()
            if not case.rules.declaration_extendable:
                raise _conflict(f"The preliminary notification lapsed on {day}. Publish it again.")
            if not payload.extension_order_ref:
                raise _conflict(f"The time limit ended on {day}. Give the extension_order_ref that extended it.")

    notice = StatutoryNotification(
        project_id=project_id,
        statutory_act=case.proposal.statutory_act,
        section_code=stage.code,
        notification_ref=payload.notification_ref.strip(),
        title=payload.title.strip(),
        notified_area_ha=round(sum(p.ror_area_sqm for p in parcels) / 10000, 4),
        published_at=published,
        objection_deadline_at=objection_deadline,
        extension_order_ref=payload.extension_order_ref,
        document_id=_document_id(db, case.project, payload.document_uid),
        is_synthetic=case.project.is_synthetic,
    )
    db.add(notice)
    before, after = {"PRELIMINARY": ("Candidate", "Notified"), "DECLARATION": ("Notified", "Declared")}.get(
        payload.kind, (None, None)
    )
    for parcel in parcels:
        if parcel.state_status == before:
            parcel.state_status = after
    if payload.kind != "SIA":
        case.project.notified_area_ha = notice.notified_area_ha
    refresh_deadline(db, case.proposal)
    _save(
        db, request, user, f"{payload.kind}_NOTIFICATION_RECORDED", "STATUTORY_NOTIFICATION", notice.notification_ref,
        {"project_id": project_id, "published_on": str(payload.published_on), "parcels": len(parcels)},
    )
    return _notification_json(notice)


def _iso(value: Optional[datetime]) -> Optional[str]:
    return as_utc(value).astimezone(IST).isoformat() if value else None


def _day(value: Optional[datetime]) -> Optional[str]:
    return str(as_utc(value).astimezone(IST).date()) if value else None


def _notification_json(n: StatutoryNotification) -> Dict[str, Any]:
    return {
        "section_code": n.section_code,
        "notification_ref": n.notification_ref,
        "title": n.title,
        "published_on": _day(n.published_at),
        "objections_until": _day(n.objection_deadline_at),
        "notified_area_ha": n.notified_area_ha,
        "extension_order_ref": n.extension_order_ref,
    }


# ---------------------------------------------------------------------------
# Objections
# ---------------------------------------------------------------------------

# The Acts set no period for deciding an objection, so this is a working target.
OBJECTION_DECISION_DAYS = 30


class ObjectionRequest(BaseModel):
    complainant_name: str = Field(min_length=2, max_length=255)
    summary: str = Field(min_length=10, max_length=5000)
    filed_on: date
    parcel_code: Optional[str] = None


class HearingRequest(BaseModel):
    hearing_at: datetime


class DecisionRequest(BaseModel):
    outcome: Literal["ALLOWED", "DISALLOWED"]
    order_ref: str = Ref
    reasons: str = Field(min_length=10, max_length=5000)


@router.post("/projects/{project_id}/objections", status_code=201)
def file_objection(
    project_id: str,
    payload: ObjectionRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    case = _Case(db, user, project_id)
    case.require("OBJECTIONS", first="PRELIMINARY", last="OBJECTIONS")
    notice = latest_notification(db, project_id, "PRELIMINARY")
    if not notice:
        raise _conflict("Objections open once the preliminary notification is published.")
    filed = _start_of_day(payload.filed_on, "filed_on")
    if filed < as_utc(notice.published_at) or filed > as_utc(notice.objection_deadline_at):
        raise _conflict(
            f"Objections are accepted from {_day(notice.published_at)} to {_day(notice.objection_deadline_at)}."
        )
    parcel = _parcel(db, case.project, payload.parcel_code) if payload.parcel_code else None
    objection = ObjectionGrievance(
        docket_ref=f"OBJ-{payload.filed_on.year}-{uuid.uuid4().hex[:8].upper()}",
        project_id=project_id,
        parcel_id=parcel.id if parcel else None,
        statutory_section=case.rules.objection_section,
        complainant_name=payload.complainant_name.strip(),
        summary=payload.summary.strip(),
        filed_at=filed,
        sla_due_at=filed + timedelta(days=OBJECTION_DECISION_DAYS),
        status="OPEN",
    )
    db.add(objection)
    if parcel and parcel.state_status in ("Candidate", "Notified"):
        parcel.state_status = "UnderObjection"
    _save(
        db, request, user, "OBJECTION_FILED", "OBJECTION", objection.docket_ref,
        {"project_id": project_id, "parcel_code": payload.parcel_code},
    )
    return _objection_json(objection, True)


def _open_objection(db: Session, user: User, docket_ref: str) -> Tuple[_Case, ObjectionGrievance]:
    found = db.query(ObjectionGrievance).filter(ObjectionGrievance.docket_ref == docket_ref).first()
    if not found:
        raise HTTPException(status_code=404, detail="Objection not found.")
    case = _Case(db, user, found.project_id)
    case.require("OBJECTIONS", first="PRELIMINARY")
    db.refresh(found)
    if found.status not in ("OPEN", "HEARING"):
        raise _conflict("This objection is already decided.")
    return case, found


@router.post("/objections/{docket_ref}/hearing")
def schedule_hearing(
    docket_ref: str,
    payload: HearingRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _, objection = _open_objection(db, user, docket_ref)
    hearing = payload.hearing_at if payload.hearing_at.tzinfo else payload.hearing_at.replace(tzinfo=IST)
    objection.hearing_at = hearing.astimezone(timezone.utc)
    objection.status = "HEARING"
    _save(db, request, user, "OBJECTION_HEARING_SET", "OBJECTION", docket_ref, {"hearing_at": hearing.isoformat()})
    return _objection_json(objection, True)


@router.post("/objections/{docket_ref}/decision")
def decide_objection(
    docket_ref: str,
    payload: DecisionRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """ALLOWED takes the parcel out of the acquisition. DISALLOWED lets it continue."""
    _, objection = _open_objection(db, user, docket_ref)
    if not objection.hearing_at or as_utc(objection.hearing_at) > datetime.now(timezone.utc):
        raise _conflict("The objector must be heard before a decision is recorded.")
    objection.status = "RESOLVED" if payload.outcome == "ALLOWED" else "DISMISSED"
    objection.resolution_order_ref = payload.order_ref.strip()
    objection.decision_reasons = payload.reasons.strip()
    objection.resolved_at = datetime.now(timezone.utc)
    db.flush()
    parcel = db.get(Parcel, objection.parcel_id) if objection.parcel_id else None
    if parcel and payload.outcome == "ALLOWED":
        if active_award(db, parcel.id):
            raise _conflict("This parcel already has an award, so it cannot be excluded.")
        parcel.state_status = "Excluded"
    elif parcel and parcel.state_status == "UnderObjection":
        parcel.state_status = settled_status(db, parcel)
    _save(
        db, request, user, f"OBJECTION_{payload.outcome}", "OBJECTION", docket_ref,
        {"order_ref": objection.resolution_order_ref, "parcel_id": objection.parcel_id},
    )
    return _objection_json(objection, True)


def _objection_json(o: ObjectionGrievance, show_person: bool) -> Dict[str, Any]:
    return {
        "docket_ref": o.docket_ref,
        "parcel_id": o.parcel_id,
        "statutory_section": o.statutory_section,
        "complainant_name": o.complainant_name if show_person else None,
        "summary": o.summary if show_person else None,
        "filed_on": _day(o.filed_at),
        "decision_due_on": _day(o.sla_due_at),
        "hearing_at": _iso(o.hearing_at),
        "status": o.status,
        "order_ref": o.resolution_order_ref,
    }


# ---------------------------------------------------------------------------
# Awards
# ---------------------------------------------------------------------------

class AwardRequest(BaseModel):
    parcel_code: str
    award_ref: str = Ref
    award_date: date
    # The highest of the Section 26(1) values: stamp duty rate, average sale price, consented amount
    market_rate_sqm: float = Field(gt=0, allow_inf_nan=False)
    multiplication_factor: float = Field(ge=1, le=2)
    assets_value_inr: float = Rupees
    extension_order_ref: Optional[str] = OptionalRef
    # Needed to replace an earlier award on the same parcel
    correction_reason: Optional[str] = Field(default=None, min_length=10, max_length=2000)
    document_uid: Optional[str] = None


@router.post("/projects/{project_id}/awards", status_code=201)
def record_award(
    project_id: str,
    payload: AwardRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    case = _Case(db, user, project_id)
    case.require("AWARD")
    act = case.proposal.statutory_act
    declaration = latest_notification(db, project_id, "DECLARATION")
    if not declaration:
        raise _conflict("No declaration is recorded for this project.")
    awarded = _start_of_day(payload.award_date, "award_date")
    if awarded < as_utc(declaration.published_at):
        raise _conflict("An award cannot be dated before the declaration.")

    parcel = _parcel(db, case.project, payload.parcel_code)
    if parcel.has_court_stay or parcel.state_status in ("Excluded", "Quarantined"):
        raise _conflict(
            "This parcel is under a court stay." if parcel.has_court_stay else f"This parcel is {parcel.state_status}."
        )
    previous = active_award(db, parcel.id)
    if previous:
        if not payload.correction_reason:
            raise _conflict("This parcel already has an award. Give a correction_reason to replace it.")
        if db.query(Payment).filter(Payment.parcel_id == parcel.id, Payment.status != "FAILED").count():
            raise _conflict("Payments are already recorded against the existing award.")
        previous.status = "SUPERSEDED"
        db.flush()

    late_months = _late_award_months(db, case, payload, awarded)
    # Section 30(3): from the SIA notification where there was one, else the preliminary notification.
    starts = latest_notification(db, project_id, "SIA") or latest_notification(db, project_id, "PRELIMINARY")
    days = max(0, (awarded - as_utc(starts.published_at)).days)
    calc = cxx_bridge.calculate_award(
        {
            "circleRateSqm": payload.market_rate_sqm, "areaSqm": parcel.ror_area_sqm,
            "ruralFactor": payload.multiplication_factor, "structureValue": payload.assets_value_inr,
            "mangoTrees": 0, "teakTrees": 0, "borewells": 0, "interestMonths": 0,
        }
    )
    additional = round(calc["multipliedLandValue"] * 0.12 * days / 365, 2)
    subtotal = calc["totalAward"] + additional
    delay = round(subtotal * 0.05 * late_months, 2)
    award = Award(
        award_ref=payload.award_ref.strip(),
        project_id=project_id,
        parcel_id=parcel.id,
        statutory_act=act,
        base_land_value_inr=calc["baseLandValue"],
        multiplied_land_value_inr=calc["multipliedLandValue"],
        assets_value_inr=calc["totalAssetsValue"],
        solatium_inr=calc["solatium"],
        additional_interest_inr=additional,
        delay_compensation_inr=delay,
        total_award_inr=round(subtotal + delay, 2),
        declared_at=awarded,
        extension_order_ref=payload.extension_order_ref,
        correction_reason=payload.correction_reason,
        document_id=_document_id(db, case.project, payload.document_uid),
    )
    db.add(award)
    parcel.sanctioned_amount_inr = award.total_award_inr
    parcel.state_status = "Awarded"
    db.query(Household).filter(Household.parcel_id == parcel.id, Household.category == "TitleHolder").update(
        {"has_award_mapping": True}
    )
    refresh_deadline(db, case.proposal)
    _save(
        db, request, user, "AWARD_CORRECTED" if previous else "AWARD_RECORDED", "AWARD", award.award_ref,
        {"project_id": project_id, "parcel_code": parcel.parcel_code, "total_award_inr": award.total_award_inr},
    )
    return {**_award_json(award), "interest_days": days}


def _late_award_months(db: Session, case: _Case, payload: AwardRequest, awarded: datetime) -> int:
    """Refuses an award after the time limit, and returns the months that earn delay compensation."""
    limit = legal_deadline(db, case.project.project_id, case.proposal.statutory_act, "AWARD", datetime.now(timezone.utc))
    if not limit or awarded <= limit:
        return 0
    day = limit.astimezone(IST).date()
    extra = case.rules.award_extension_months
    if extra and awarded > add_months(limit, extra):
        raise _conflict(f"The acquisition lapsed: the award was due by {day}, or within {extra} months after it.")
    if not payload.extension_order_ref:
        raise _conflict(f"The award was due by {day}. Give the extension_order_ref with the recorded reasons.")
    # Railways Act s.20F(2), second proviso: 5% of the award for each month of the extended period.
    return math.ceil((awarded - limit).days / 30.4375) if case.proposal.statutory_act == "RAILWAYS_ACT_1989" else 0


def _award_json(a: Award) -> Dict[str, Any]:
    return {
        "award_ref": a.award_ref,
        "parcel_id": a.parcel_id,
        "award_date": _day(a.declared_at),
        "base_land_value_inr": a.base_land_value_inr,
        "multiplied_land_value_inr": a.multiplied_land_value_inr,
        "assets_value_inr": a.assets_value_inr,
        "solatium_inr": a.solatium_inr,
        "additional_interest_inr": a.additional_interest_inr,
        "delay_compensation_inr": a.delay_compensation_inr,
        "total_award_inr": a.total_award_inr,
        "status": a.status,
    }


# ---------------------------------------------------------------------------
# Court stays
# ---------------------------------------------------------------------------

class StayRequest(BaseModel):
    case_ref: str = Ref
    court_name: str = Field(min_length=3, max_length=255)
    stayed_from: date
    parcel_code: Optional[str] = None  # leave out when the whole project is stayed


class VacateRequest(BaseModel):
    vacated_on: date
    order_ref: str = Ref


@router.post("/projects/{project_id}/court-stays", status_code=201)
def record_stay(
    project_id: str,
    payload: StayRequest,
    request: Request,
    user: User = Depends(require_roles(CASE_OFFICERS)),
    db: Session = Depends(get_db),
):
    case = _Case(db, user, project_id)
    parcel = _parcel(db, case.project, payload.parcel_code) if payload.parcel_code else None
    stay = CourtStay(
        project_id=project_id,
        parcel_id=parcel.id if parcel else None,
        case_ref=payload.case_ref.strip(),
        court_name=payload.court_name.strip(),
        stayed_from=_start_of_day(payload.stayed_from, "stayed_from"),
    )
    db.add(stay)
    if parcel:
        parcel.has_court_stay = True
        parcel.stay_case_ref = stay.case_ref
        parcel.state_status = "InjunctionImposed"
    refresh_deadline(db, case.proposal)
    _save(
        db, request, user, "COURT_STAY_RECORDED", "COURT_STAY", stay.case_ref,
        {"project_id": project_id, "parcel_code": payload.parcel_code},
    )
    return _stay_json(stay)


@router.post("/court-stays/{stay_id}/vacate")
def vacate_stay(
    stay_id: int,
    payload: VacateRequest,
    request: Request,
    user: User = Depends(require_roles(CASE_OFFICERS)),
    db: Session = Depends(get_db),
):
    stay = db.get(CourtStay, stay_id)
    if not stay:
        raise HTTPException(status_code=404, detail="Court stay not found.")
    case = _Case(db, user, stay.project_id)
    db.refresh(stay)
    if stay.vacated_at:
        raise _conflict("This stay is already vacated.")
    vacated = _start_of_day(payload.vacated_on, "vacated_on")
    if vacated < as_utc(stay.stayed_from):
        raise HTTPException(status_code=422, detail="vacated_on is before the stay began.")
    stay.vacated_at = vacated
    stay.vacation_order_ref = payload.order_ref.strip()
    db.flush()
    if stay.parcel_id:
        parcel = db.get(Parcel, stay.parcel_id)
        remaining = (
            db.query(CourtStay).filter(CourtStay.parcel_id == parcel.id, CourtStay.vacated_at.is_(None)).first()
        )
        parcel.has_court_stay = remaining is not None
        parcel.stay_case_ref = remaining.case_ref if remaining else None
        if not remaining:
            parcel.state_status = settled_status(db, parcel)
    refresh_deadline(db, case.proposal)
    _save(db, request, user, "COURT_STAY_VACATED", "COURT_STAY", stay.case_ref, {"order_ref": stay.vacation_order_ref})
    return _stay_json(stay)


def _stay_json(s: CourtStay) -> Dict[str, Any]:
    return {
        "id": s.id, "case_ref": s.case_ref, "court_name": s.court_name, "parcel_id": s.parcel_id,
        "stayed_from": _day(s.stayed_from), "vacated_on": _day(s.vacated_at), "vacation_order_ref": s.vacation_order_ref,
    }


# ---------------------------------------------------------------------------
# Affected families and R&R
# ---------------------------------------------------------------------------

class HouseholdRequest(BaseModel):
    head_name: str = Field(min_length=2, max_length=255)
    category: Literal["TitleHolder", "Tenant", "Artisan", "LivelihoodDependent"]
    family_member_count: int = Field(default=1, ge=1, le=100)
    is_displaced: bool = False
    is_vulnerable: bool = False
    parcel_code: Optional[str] = None


class EntitlementRequest(BaseModel):
    entitlement_type: Literal[
        "HOUSING_UNIT", "ANNUITY_OR_LUMPSUM", "SUBSISTENCE_GRANT", "TRANSPORT_ALLOWANCE", "RESETTLEMENT_ALLOWANCE"
    ]
    amount_inr: float = Rupees


class IneligibleRequest(BaseModel):
    speaking_order_ref: str = Ref


@router.post("/projects/{project_id}/households", status_code=201)
def add_household(
    project_id: str,
    payload: HouseholdRequest,
    request: Request,
    user: User = Depends(require_roles(FAMILY_OFFICERS)),
    db: Session = Depends(get_db),
):
    project = authorized_project(db, user, project_id)
    parcel = _parcel(db, project, payload.parcel_code) if payload.parcel_code else None
    household = Household(
        household_code=f"HH-{uuid.uuid4().hex[:10].upper()}",
        project_id=project_id,
        parcel_id=parcel.id if parcel else None,
        head_name=payload.head_name.strip(),
        category=payload.category,
        family_member_count=payload.family_member_count,
        is_displaced=payload.is_displaced,
        is_vulnerable=payload.is_vulnerable,
        has_award_mapping=bool(parcel and payload.category == "TitleHolder" and active_award(db, parcel.id)),
        is_synthetic=project.is_synthetic,
    )
    db.add(household)
    _save(db, request, user, "HOUSEHOLD_ADDED", "HOUSEHOLD", household.household_code, {"project_id": project_id})
    return {"household_code": household.household_code}


def _household(db: Session, user: User, code: str) -> Household:
    household = db.query(Household).filter(Household.household_code == code).first()
    if not household:
        raise HTTPException(status_code=404, detail="Household not found.")
    authorized_project(db, user, household.project_id)
    return household


@router.post("/households/{household_code}/entitlements", status_code=201)
def add_entitlement(
    household_code: str,
    payload: EntitlementRequest,
    request: Request,
    user: User = Depends(require_roles(FAMILY_OFFICERS)),
    db: Session = Depends(get_db),
):
    household = _household(db, user, household_code)
    db.add(
        RnREntitlement(
            household_id=household.id,
            entitlement_type=payload.entitlement_type,
            amount_inr=payload.amount_inr,
            status="SANCTIONED",
        )
    )
    household.has_rnr_mapping = True
    household.is_reviewed_ineligible = False
    _save(
        db, request, user, "RNR_ENTITLEMENT_ADDED", "HOUSEHOLD", household_code,
        {"type": payload.entitlement_type, "amount_inr": payload.amount_inr},
    )
    return {"household_code": household_code, "has_rnr_mapping": True}


@router.post("/households/{household_code}/ineligible")
def mark_ineligible(
    household_code: str,
    payload: IneligibleRequest,
    request: Request,
    user: User = Depends(require_roles(FAMILY_OFFICERS)),
    db: Session = Depends(get_db),
):
    household = _household(db, user, household_code)
    if household.has_rnr_mapping:
        raise _conflict("This household already has an R&R entitlement.")
    household.is_reviewed_ineligible = True
    household.speaking_order_ref = payload.speaking_order_ref.strip()
    _save(
        db, request, user, "HOUSEHOLD_INELIGIBLE", "HOUSEHOLD", household_code,
        {"speaking_order_ref": household.speaking_order_ref},
    )
    return {"household_code": household_code, "is_reviewed_ineligible": True}


# ---------------------------------------------------------------------------
# Possession
# ---------------------------------------------------------------------------

class PossessionRequest(BaseModel):
    parcel_code: str
    panchnama_ref: str = Ref
    handed_over_to: str = Field(min_length=2, max_length=255)
    handed_over_on: date
    notice_served_on: Optional[date] = None
    document_uid: Optional[str] = None


@router.post("/projects/{project_id}/possession", status_code=201)
def record_possession(
    project_id: str,
    payload: PossessionRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    case = _Case(db, user, project_id)
    case.require("POSSESSION", first="PAYMENT")
    parcel = _parcel(db, case.project, payload.parcel_code)
    if parcel.has_court_stay:
        raise _conflict("This parcel is under a court stay.")
    if not is_paid(db, parcel):
        raise _conflict("Compensation for this parcel is not fully paid.")
    handed = _start_of_day(payload.handed_over_on, "handed_over_on")
    if handed < as_utc(active_award(db, parcel.id).declared_at):
        raise _conflict("Possession cannot be dated before the award.")
    notice = _start_of_day(payload.notice_served_on, "notice_served_on") if payload.notice_served_on else None
    wait = case.rules.possession_notice_days
    if wait and (not notice or handed < notice + timedelta(days=wait)):
        raise _conflict(f"The Act gives the occupant {wait} days after the notice. Give a notice_served_on that allows it.")
    db.add(
        PossessionRecord(
            parcel_id=parcel.id,
            panchnama_ref=payload.panchnama_ref.strip(),
            handed_over_to=payload.handed_over_to.strip(),
            handed_over_by=user.full_name,
            notice_served_at=notice,
            handed_over_at=handed,
            document_id=_document_id(db, case.project, payload.document_uid),
        )
    )
    parcel.possession_status = "HANDED_OVER"
    parcel.state_status = "PossessionHandedOver"
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise _conflict("Possession of this parcel is already recorded.")
    taken = db.query(Parcel).filter(Parcel.project_id == project_id, Parcel.possession_status == "HANDED_OVER").all()
    case.project.acquired_area_ha = round(sum(p.ror_area_sqm for p in taken) / 10000, 4)
    _save(
        db, request, user, "POSSESSION_RECORDED", "PARCEL", parcel.parcel_code,
        {"project_id": project_id, "panchnama_ref": payload.panchnama_ref},
    )
    return {"parcel_code": parcel.parcel_code, "acquired_area_ha": case.project.acquired_area_ha}


# ---------------------------------------------------------------------------
# Everything recorded for one project
# ---------------------------------------------------------------------------

@router.get("/projects/{project_id}/lifecycle")
def project_lifecycle(
    project_id: str,
    user: User = Depends(require_roles(PERSONAL_DATA_ROLES + ("REQUIRING_BODY",))),
    db: Session = Depends(get_db),
):
    project = authorized_project(db, user, project_id)
    proposal = db.query(Proposal).filter(Proposal.project_id == project_id).order_by(Proposal.id.desc()).first()
    case: Optional[Dict[str, Any]] = None
    if proposal:
        stages = get_stages(proposal.statutory_act)
        index = find_stage_index(stages, proposal.current_stage)
        following = stages[index + 1] if index + 1 < len(stages) else None
        is_open = proposal.status not in ("REJECTED", "CLOSED")
        case = {
            "docket_id": proposal.docket_id,
            "statutory_act": proposal.statutory_act,
            "stage": stages[index].code,
            "stage_label": stages[index].label,
            "status": proposal.status,
            "due_on": _day(proposal.stage_deadline_at),
            "blocked_by": stage_blockers(db, proposal, stages[index], following) if is_open and following else [],
        }

    def rows(model, order) -> List[Any]:
        return db.query(model).filter(model.project_id == project_id).order_by(order).all()

    show_person = user.role in PERSONAL_DATA_ROLES
    possession = (
        db.query(PossessionRecord, Parcel.parcel_code)
        .join(Parcel, Parcel.id == PossessionRecord.parcel_id)
        .filter(Parcel.project_id == project_id)
        .all()
    )
    return {
        "project_id": project_id,
        "project_name": project.project_name,
        "state": project.state,
        "district": project.district,
        "alignment_length_km": project.alignment_length_km,
        "budget_cr": project.budget_cr,
        "forecast": forecast(db, proposal, stage_durations(db)) if proposal else None,
        "status": project.status,
        "case": case,
        "notifications": [_notification_json(n) for n in rows(StatutoryNotification, StatutoryNotification.published_at)],
        "objections": [_objection_json(o, show_person) for o in rows(ObjectionGrievance, ObjectionGrievance.id)],
        "court_stays": [_stay_json(s) for s in rows(CourtStay, CourtStay.id)],
        "awards": [_award_json(a) for a in rows(Award, Award.id)],
        "possession": [
            {"parcel_code": code, "panchnama_ref": r.panchnama_ref, "handed_over_on": _day(r.handed_over_at)}
            for r, code in possession
        ],
    }


@router.get("/forecasts")
def list_forecasts(
    user: User = Depends(require_roles(PERSONAL_DATA_ROLES + ("REQUIRING_BODY",))),
    db: Session = Depends(get_db),
):
    """Open cases of the officer's area, those most likely to be late first."""
    durations = stage_durations(db)
    cases = (
        db.query(Proposal)
        .filter(
            Proposal.status.in_(("IN_PROGRESS", "SENT_BACK")),
            jurisdiction_clause(user, state=Proposal.state, district=Proposal.district, project_id=Proposal.project_id),
        )
        .order_by(Proposal.id.desc())
        .limit(200)
    )
    views = [forecast(db, p, durations) for p in cases]
    return {"forecasts": sorted(views, key=lambda v: (RISK_ORDER[v["risk"]], v["legal_limit"] or "9999"))}
