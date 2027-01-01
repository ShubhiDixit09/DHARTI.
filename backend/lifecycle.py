"""Statutory rules over the recorded facts of an acquisition.

Stages advance only when the records the law requires exist, and time limits run from the
date a notification was published, not from when an officer pressed a button.

Sources: RFCTLARR Act 2013 s.15, 19(7), 25, 30(3), 38; National Highways Act 1956 s.3C, 3D(3),
3E; Railways Act 1989 s.20D, 20E(3), 20F(2), 20-I. STATE_ACT limits are placeholders, because
they differ from state to state.
"""

from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import TYPE_CHECKING, Dict, List, Optional, Tuple

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.db.models import (
    Award,
    CourtStay,
    Household,
    LgdDistrict,
    ObjectionGrievance,
    Parcel,
    Payment,
    PossessionRecord,
    Project,
    Proposal,
    StatutoryNotification,
)

if TYPE_CHECKING:
    from backend.workflow import StageSpec


@dataclass(frozen=True)
class ActRules:
    objection_section: str
    objection_days: int
    # Months allowed from the preliminary notification to the declaration, and from there to the award
    declaration_months: Optional[int]
    award_months: Optional[int]
    # Whether the Act lets the government or authority extend each limit
    declaration_extendable: bool
    award_extension_months: Optional[int]  # 0 means extendable with no fixed maximum
    possession_notice_days: int


ACT_RULES: Dict[str, ActRules] = {
    "RFCTLARR_2013": ActRules("RFCTLARR_15", 60, 12, 12, True, 0, 0),
    "NH_ACT_1956": ActRules("NH_3C", 21, 12, None, False, None, 60),
    "RAILWAYS_ACT_1989": ActRules("RAILWAYS_20D", 30, 12, 12, False, 6, 60),
    "STATE_ACT": ActRules("STATE_OBJECTION", 30, None, None, True, 0, 0),
}

MONEY_TOLERANCE = 0.01
IST = timezone(timedelta(hours=5, minutes=30))


def as_utc(value: datetime) -> datetime:
    # SQLite returns naive datetimes.
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def add_months(start: datetime, months: int) -> datetime:
    start = as_utc(start).astimezone(IST)  # legal dates are Indian calendar days
    index = start.month - 1 + months
    year, month = start.year + index // 12, index % 12 + 1
    day = min(start.day, calendar.monthrange(year, month)[1])
    return start.replace(year=year, month=month, day=day).astimezone(timezone.utc)


def latest_notification(db: Session, project_id: str, kind: str) -> Optional[StatutoryNotification]:
    """kind is SIA, PRELIMINARY or DECLARATION."""
    from backend.workflow import WORKFLOW_DEFINITIONS

    codes = [s.code for stages in WORKFLOW_DEFINITIONS.values() for s in stages if s.kind == kind]
    return (
        db.query(StatutoryNotification)
        .filter(StatutoryNotification.project_id == project_id, StatutoryNotification.section_code.in_(codes))
        .order_by(StatutoryNotification.published_at.desc())
        .first()
    )


def _extend_for_stays(db: Session, project_id: str, start: datetime, deadline: datetime, now: datetime) -> datetime:
    """Adds the time the whole project was under a court stay. Overlapping stays count once."""
    stays = (
        db.query(CourtStay)
        .filter(CourtStay.project_id == project_id, CourtStay.parcel_id.is_(None))
        .order_by(CourtStay.stayed_from)
        .all()
    )
    counted_until = start
    for stay in stays:
        begin = max(as_utc(stay.stayed_from), counted_until)
        end = as_utc(stay.vacated_at) if stay.vacated_at else now
        if begin < deadline and end > begin:
            deadline += end - begin
            counted_until = end
    return deadline


def legal_deadline(db: Session, project_id: str, act: str, kind: str, now: datetime) -> Optional[datetime]:
    """The date the Act sets for a step, or None when it sets none or the clock has not started."""
    rules = ACT_RULES[act]
    if kind == "OBJECTIONS":
        notice = latest_notification(db, project_id, "PRELIMINARY")
        return as_utc(notice.objection_deadline_at) if notice and notice.objection_deadline_at else None
    if kind in ("DECLARATION", "AWARD"):
        trigger = latest_notification(db, project_id, "PRELIMINARY" if kind == "DECLARATION" else "DECLARATION")
        months = rules.declaration_months if kind == "DECLARATION" else rules.award_months
        if not trigger or not months:
            return None
        start = as_utc(trigger.published_at)
        return _extend_for_stays(db, project_id, start, add_months(start, months), now)
    if kind == "PAYMENT" and act == "RFCTLARR_2013":
        last = (
            db.query(Award)
            .filter(Award.project_id == project_id, Award.status == "DECLARED")
            .order_by(Award.declared_at.desc())
            .first()
        )
        return add_months(as_utc(last.declared_at), 3) if last else None
    return None


def stage_deadline(db: Session, proposal: Proposal, stage: "StageSpec", now: datetime) -> Optional[datetime]:
    """The legal date when there is one, otherwise the department's own working target."""
    if proposal.project_id:
        db.flush()
        legal = legal_deadline(db, proposal.project_id, proposal.statutory_act, stage.kind, now)
        if legal:
            return legal
    return now + timedelta(days=stage.deadline_days) if stage.deadline_days else None


def refresh_deadline(db: Session, proposal: Proposal) -> None:
    """Call after recording a fact that can move the current stage's legal date."""
    from backend.workflow import find_stage_index, get_stages

    stages = get_stages(proposal.statutory_act)
    stage = stages[find_stage_index(stages, proposal.current_stage)]
    db.flush()
    legal = legal_deadline(db, proposal.project_id, proposal.statutory_act, stage.kind, datetime.now(timezone.utc))
    if legal:
        proposal.stage_deadline_at = legal


# ---------------------------------------------------------------------------
# What blocks a stage
# ---------------------------------------------------------------------------

def _unmapped_vulnerable_households(db: Session, project_id: str) -> int:
    return (
        db.query(Household)
        .filter(
            Household.project_id == project_id,
            Household.is_vulnerable.is_(True),
            Household.has_award_mapping.is_(False),
            Household.has_rnr_mapping.is_(False),
            Household.is_reviewed_ineligible.is_(False),
        )
        .count()
    )


def _codes(parcels: List[Parcel]) -> str:
    names = ", ".join(p.parcel_code for p in parcels[:5])
    return names + (f" and {len(parcels) - 5} more" if len(parcels) > 5 else "")


def _awards_and_payments(db: Session, project_id: str) -> Tuple[Dict[int, float], Dict[int, float]]:
    """Award total and settled total for each parcel, read once for the whole project."""
    awards = db.query(Award.parcel_id, Award.total_award_inr).filter(
        Award.project_id == project_id, Award.status == "DECLARED"
    )
    paid = (
        db.query(Payment.parcel_id, func.sum(Payment.disbursed_amount_inr))
        .filter(Payment.project_id == project_id, Payment.status == "SETTLED")
        .group_by(Payment.parcel_id)
    )
    return {k: v for k, v in awards}, {k: v for k, v in paid}


def is_paid(db: Session, parcel: Parcel) -> bool:
    award = active_award(db, parcel.id)
    if not award:
        return False
    paid = sum(
        p.disbursed_amount_inr
        for p in db.query(Payment).filter(Payment.parcel_id == parcel.id, Payment.status == "SETTLED")
    )
    return paid + MONEY_TOLERANCE >= award.total_award_inr


def active_award(db: Session, parcel_id: int) -> Optional[Award]:
    return db.query(Award).filter(Award.parcel_id == parcel_id, Award.status == "DECLARED").first()


def settled_status(db: Session, parcel: Parcel) -> str:
    """The state a parcel returns to when an objection or stay on it ends."""
    if parcel.possession_status == "HANDED_OVER":
        return "PossessionHandedOver"
    if active_award(db, parcel.id):
        return "Awarded"
    undecided = (
        db.query(ObjectionGrievance)
        .filter(ObjectionGrievance.parcel_id == parcel.id, ObjectionGrievance.status.in_(("OPEN", "HEARING")))
        .count()
    )
    if undecided:
        return "UnderObjection"
    if latest_notification(db, parcel.project_id, "DECLARATION"):
        return "Declared"
    return "Notified" if latest_notification(db, parcel.project_id, "PRELIMINARY") else "Candidate"


def stage_blockers(db: Session, proposal: Proposal, stage: "StageSpec", next_stage: Optional["StageSpec"]) -> List[str]:
    """Reasons the current stage cannot be approved yet. Empty when it can."""
    if stage.kind in ("SUBMISSION", "SCRUTINY"):
        return []
    if not proposal.project_id:
        return ["This proposal has no project. Send it back to scrutiny so that one is created."]

    pid = proposal.project_id
    now = datetime.now(timezone.utc)
    blockers: List[str] = []
    parcels = (
        db.query(Parcel)
        .filter(Parcel.project_id == pid, Parcel.state_status != "Excluded")
        .order_by(Parcel.parcel_code)
        .all()
    )
    # A court stay bars an award or payment, so a stayed parcel does not hold up the others.
    # It still has to be settled before the case can close.
    unstayed = [p for p in parcels if not p.has_court_stay]
    if stage.kind == "PRELIMINARY":
        if not parcels:
            blockers.append("No parcels are recorded. Import the land records first.")
        if not latest_notification(db, pid, "PRELIMINARY"):
            blockers.append(f"Record the published {stage.statutory_ref} notification first.")
    elif stage.kind == "OBJECTIONS":
        notice = latest_notification(db, pid, "PRELIMINARY")
        if not notice:
            blockers.append("No preliminary notification is recorded.")
        elif notice.objection_deadline_at and as_utc(notice.objection_deadline_at) > now:
            blockers.append(f"The objection period is open until {as_utc(notice.objection_deadline_at).astimezone(IST).date()}.")
        undecided = (
            db.query(ObjectionGrievance)
            .filter(ObjectionGrievance.project_id == pid, ObjectionGrievance.status.in_(("OPEN", "HEARING")))
            .count()
        )
        if undecided:
            blockers.append(f"{undecided} objection(s) are still undecided.")
    elif stage.kind == "DECLARATION":
        if not latest_notification(db, pid, "DECLARATION"):
            blockers.append(f"Record the published {stage.statutory_ref} declaration first.")
    elif stage.kind == "AWARD":
        awards, _ = _awards_and_payments(db, pid)
        missing = [p for p in unstayed if p.id not in awards]
        if missing or not parcels:
            blockers.append(f"No award is recorded for {_codes(missing) or 'any parcel'}.")
    elif stage.kind == "PAYMENT":
        awards, paid = _awards_and_payments(db, pid)
        unpaid = [p for p in unstayed if p.id not in awards or paid.get(p.id, 0) + MONEY_TOLERANCE < awards[p.id]]
        if unpaid or not parcels:
            blockers.append(f"Statutory deposit embargo: compensation is not fully paid for {_codes(unpaid) or 'any parcel'}.")
    elif stage.kind == "POSSESSION":
        recorded = {
            r.parcel_id for r in db.query(PossessionRecord).filter(PossessionRecord.parcel_id.in_([p.id for p in parcels]))
        }
        missing = [p for p in parcels if p.id not in recorded]
        if missing or not parcels:
            blockers.append(f"No possession record for {_codes(missing) or 'any parcel'}.")

    if stage.kind == "RNR" or (next_stage and next_stage.kind == "AWARD"):
        unmapped = _unmapped_vulnerable_households(db, pid)
        if unmapped:
            blockers.append(f"SIA safeguard block: {unmapped} vulnerable household(s) are not linked to an award or R&R.")
    return blockers


# ---------------------------------------------------------------------------
# Project record
# ---------------------------------------------------------------------------

def ensure_project(db: Session, proposal: Proposal) -> None:
    """Scrutiny approval opens the project that parcels, notices and awards belong to."""
    if proposal.project_id:
        return
    place = (
        db.query(LgdDistrict)
        .filter(
            func.lower(LgdDistrict.state_name) == proposal.state.lower(),
            func.lower(LgdDistrict.district_name) == proposal.district.lower(),
        )
        .first()
    )
    project = Project(
        project_id=proposal.docket_id.replace("REQ-", "PRJ-", 1),
        project_name=proposal.project_name,
        sector=proposal.sector,
        corridor_code=proposal.corridor_code,
        requiring_body=proposal.requiring_body,
        sponsoring_ministry=proposal.sponsoring_ministry,
        competent_authority=f"Competent Authority, {proposal.district}",
        statutory_act=proposal.statutory_act,
        state=proposal.state,
        district=proposal.district,
        alignment_length_km=proposal.alignment_length_km,
        target_area_ha=proposal.target_area_ha,
        budget_cr=proposal.budget_cr,
        state_lgd_code=place.state_code if place else None,
        district_lgd_code=place.district_code if place else None,
        data_origin="PROPOSAL",
        is_synthetic=False,
    )
    db.add(project)
    db.flush()
    proposal.project_id = project.project_id


def sync_project_status(db: Session, proposal: Proposal) -> None:
    status = {"REJECTED": "WITHDRAWN", "CLOSED": "COMPLETED"}.get(proposal.status)
    if status and proposal.project_id:
        db.get(Project, proposal.project_id).status = status
