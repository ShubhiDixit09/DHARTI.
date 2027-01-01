"""Delay forecast for an acquisition.

It compares the time a stage usually takes with the date the law sets for it. "Usually" is the middle
value of the finished stages in this database. Until three are on record it is the department's own
target for the stage. Every answer says which of the two it used, and why the risk is what it is.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from math import ceil
from statistics import median
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.db.models import CourtStay, ObjectionGrievance, Parcel, Payment, Proposal, ProposalStageHistory
from backend.lifecycle import IST, as_utc, legal_deadline
from backend.workflow import find_stage_index, get_stages

MIN_SAMPLES = 3
PAYMENT_WINDOW_DAYS = 90
RISK_ORDER = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
Durations = Dict[Tuple[str, str], List[float]]


def _days(delta: timedelta) -> float:
    return delta.total_seconds() / 86400


def _history(db: Session, proposal_ids: Optional[List[int]] = None):
    q = db.query(
        ProposalStageHistory.proposal_id, Proposal.statutory_act, ProposalStageHistory.from_stage,
        ProposalStageHistory.to_stage, ProposalStageHistory.action, ProposalStageHistory.created_at,
    ).join(Proposal, Proposal.id == ProposalStageHistory.proposal_id)
    if proposal_ids is not None:
        q = q.filter(ProposalStageHistory.proposal_id.in_(proposal_ids))
    return q.order_by(ProposalStageHistory.proposal_id, ProposalStageHistory.id)


def stage_durations(db: Session) -> Durations:
    """Days each approved stage took, from the first time it was entered. Demo cases are left out."""
    taken: Durations = defaultdict(list)
    entered: Dict[Tuple[int, str], datetime] = {}
    for pid, act, from_stage, to_stage, action, at in _history(db).filter(Proposal.is_synthetic.is_(False)):
        if action == "APPROVE" and (pid, from_stage) in entered:
            taken[(act, from_stage)].append(_days(at - entered.pop((pid, from_stage))))
        if to_stage != from_stage:
            entered.setdefault((pid, to_stage), at)
    return taken


def _date(value: Optional[datetime]) -> Optional[str]:
    return str(as_utc(value).astimezone(IST).date()) if value else None


def forecast(db: Session, proposal: Proposal, durations: Durations) -> Dict[str, Any]:
    now = datetime.now(timezone.utc)
    act = proposal.statutory_act
    stages = get_stages(act)
    index = find_stage_index(stages, proposal.current_stage)
    stage = stages[index]
    out: Dict[str, Any] = {
        "project_id": proposal.project_id,
        "project_name": proposal.project_name,
        "stage": stage.code,
        "stage_label": stage.label,
    }
    if proposal.status in ("CLOSED", "REJECTED"):
        return {**out, "risk": "LOW", "reasons": [f"The case is {proposal.status.lower()}."], "stage_done_by": None,
                "closes_by": None, "legal_limit": None, "basis": None, "payments": None}

    def usual(code: str, target: Optional[int]) -> Tuple[float, int]:
        seen = durations.get((act, code), [])
        return (median(seen), len(seen)) if len(seen) >= MIN_SAMPLES else (float(target or 0), 0)

    entered = [as_utc(at) for _, _, _, to, _, at in _history(db, [proposal.id]) if to == stage.code]
    elapsed = max(_days(now - (entered[0] if entered else as_utc(proposal.created_at))), 0.0)
    expected, samples = usual(stage.code, stage.deadline_days)
    remaining = expected - elapsed
    done_by = now + timedelta(days=max(remaining, 0))

    later = [usual(s.code, s.deadline_days) for s in stages[index + 1:-1]]
    closes_by: Optional[datetime] = done_by + timedelta(days=sum(days for days, _ in later))
    learned = sum(1 for _, n in [(expected, samples), *later] if n)

    reasons: List[str] = []
    risk = "LOW"

    def raise_to(level: str, reason: str) -> None:
        nonlocal risk
        reasons.append(reason)
        if RISK_ORDER[level] < RISK_ORDER[risk]:
            risk = level

    if remaining < 0:
        raise_to("MEDIUM", f"This stage has taken {ceil(-remaining)} day(s) longer than expected.")

    pid = proposal.project_id
    # The objection period has to run out, so its end is not a limit to keep.
    limit = legal_deadline(db, pid, act, stage.kind, now) if pid and stage.kind != "OBJECTIONS" else None
    if limit:
        slack = _days(limit - now)
        if slack < 0:
            raise_to("HIGH", f"The legal time limit ended on {_date(limit)}.")
        elif done_by > limit:
            raise_to("HIGH", f"At the usual pace this stage ends {ceil(_days(done_by - limit))} day(s) after its legal limit.")
        elif slack < 30:
            raise_to("MEDIUM", f"Only {int(slack)} day(s) are left before the legal limit.")

    payments = None
    if pid:
        stays = db.query(CourtStay).filter(CourtStay.project_id == pid, CourtStay.vacated_at.is_(None))
        if stays.filter(CourtStay.parcel_id.is_(None)).count():
            raise_to("HIGH", "A court has stayed the whole project, so no dates can be forecast.")
            done_by = closes_by = None
        stayed = db.query(Parcel).filter(Parcel.project_id == pid, Parcel.has_court_stay.is_(True)).count()
        if stayed:
            raise_to("MEDIUM", f"{stayed} parcel(s) are under a court stay.")
        undecided = (
            db.query(ObjectionGrievance)
            .filter(ObjectionGrievance.project_id == pid, ObjectionGrievance.status.in_(("OPEN", "HEARING")))
            .count()
        )
        if undecided:
            raise_to("MEDIUM", f"{undecided} objection(s) are still undecided.")
        payments = _payment_pace(db, pid, now)
        if payments and payments["days_left"] is None and stage.kind == "PAYMENT":
            raise_to("MEDIUM", f"No compensation was paid in the last {PAYMENT_WINDOW_DAYS} days.")

    return {
        **out,
        "risk": risk,
        "reasons": reasons or ["On schedule."],
        "stage_done_by": _date(done_by),
        "closes_by": _date(closes_by),
        "legal_limit": _date(limit),
        "basis": (
            f"{learned} of {len(later) + 1} remaining stages use the time earlier cases took; the rest use department targets."
            if learned
            else "Department targets. Fewer than three earlier cases have finished these stages."
        ),
        "payments": payments,
    }


def _payment_pace(db: Session, project_id: str, now: datetime) -> Optional[Dict[str, Any]]:
    """How long the unpaid amount takes at the pace of the last 90 days."""
    sanctioned, paid = (
        db.query(func.sum(Parcel.sanctioned_amount_inr), func.sum(Parcel.disbursed_amount_inr))
        .filter(Parcel.project_id == project_id)
        .one()
    )
    unpaid = (sanctioned or 0) - (paid or 0)
    if unpaid <= 0:
        return None
    recent = (
        db.query(func.sum(Payment.disbursed_amount_inr))
        .filter(
            Payment.project_id == project_id,
            Payment.status == "SETTLED",
            Payment.settled_at >= now - timedelta(days=PAYMENT_WINDOW_DAYS),
        )
        .scalar()
        or 0
    )
    days = ceil(unpaid / (recent / PAYMENT_WINDOW_DAYS)) if recent > 0 else None
    return {
        "unpaid_inr": round(unpaid, 2),
        "paid_last_90_days_inr": round(recent, 2),
        "days_left": days,
        "all_paid_by": _date(now + timedelta(days=days)) if days is not None and days < 36500 else None,
    }
