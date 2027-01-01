"""Act-specific statutory land acquisition workflow state machines.

Prevents gate skipping, enforces role authorization per transition, requires
reasons for send-back/rejection, and asks backend/lifecycle.py whether the records
the law requires for a stage exist before it can be approved.
"""

from __future__ import annotations

import hashlib
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from backend import lifecycle
from backend.audit import append_audit_event
from backend.db.models import Proposal, ProposalStageHistory, User


@dataclass(frozen=True)
class StageSpec:
    code: str
    label: str
    gate_number: int
    allowed_roles: Tuple[str, ...]
    deadline_days: Optional[int]
    statutory_ref: str
    kind: str  # what has to be on record before the stage can be approved (see backend/lifecycle.py)


WORKFLOW_DEFINITIONS: Dict[str, List[StageSpec]] = {
    "RFCTLARR_2013": [
        StageSpec("PROPOSAL_SUBMITTED", "Proposal Submitted", 1, ("REQUIRING_BODY", "ADMIN"), 15, "RFCTLARR Sec 11 Pre-Scrutiny", "SUBMISSION"),
        StageSpec("SCRUTINY", "Administrative & Eco Scrutiny", 1, ("MINISTRY_DOLR", "DISTRICT_COLLECTOR", "ADMIN"), 30, "DPR / PARIVESH Check", "SCRUTINY"),
        StageSpec("SIA_CONSULTATION", "SIA Study & Gram Sabha", 2, ("DISTRICT_COLLECTOR", "REHAB_OFFICER", "ADMIN"), 180, "RFCTLARR Sec 4-8", "SIA"),
        StageSpec("SEC11_PRELIM", "Sec 11 Preliminary Notification", 2, ("DISTRICT_COLLECTOR", "STATE_REVENUE", "ADMIN"), 60, "RFCTLARR Sec 11(1)", "PRELIMINARY"),
        StageSpec("SEC15_OBJECTIONS", "Sec 15 Objection Hearing (60-day window)", 3, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 60, "RFCTLARR Sec 15(1)-(2)", "OBJECTIONS"),
        StageSpec("SEC19_DECLARATION", "Sec 19 Final Declaration", 4, ("STATE_REVENUE", "DISTRICT_COLLECTOR", "ADMIN"), 365, "RFCTLARR Sec 19(1)", "DECLARATION"),
        StageSpec("SEC23_AWARD", "Sec 23 Enquiry & Award", 4, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 365, "RFCTLARR Sec 23 & 26-30", "AWARD"),
        StageSpec("SEC31_RNR", "Sec 31 R&R Award & Families Mapped", 4, ("REHAB_OFFICER", "DISTRICT_COLLECTOR", "ADMIN"), 90, "RFCTLARR Sec 31 & 2nd Sch", "RNR"),
        StageSpec("SEC38_PAYMENT", "Sec 38 Compensation Deposit", 5, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 90, "RFCTLARR Sec 37-38", "PAYMENT"),
        StageSpec("POSSESSION", "Physical Possession Handover", 5, ("DISTRICT_COLLECTOR", "CALA", "ADMIN"), 30, "RFCTLARR Sec 38(1)", "POSSESSION"),
        StageSpec("CLOSED", "Acquisition Closed & Mutated", 5, ("STATE_REVENUE", "DISTRICT_COLLECTOR", "ADMIN"), None, "Mutation & Audit Closure", "CLOSED"),
    ],
    "NH_ACT_1956": [
        StageSpec("PROPOSAL_SUBMITTED", "Proposal Submitted", 1, ("REQUIRING_BODY", "ADMIN"), 15, "NH Act Pre-Scrutiny", "SUBMISSION"),
        StageSpec("SCRUTINY", "Ministry & Eco Scrutiny", 1, ("MINISTRY_DOLR", "DISTRICT_COLLECTOR", "ADMIN"), 30, "DPR / PARIVESH Check", "SCRUTINY"),
        StageSpec("SEC3A_PRELIM", "Sec 3A Notification (Intention)", 2, ("MINISTRY_DOLR", "DISTRICT_COLLECTOR", "ADMIN"), 21, "NH Act Sec 3A", "PRELIMINARY"),
        StageSpec("SEC3C_OBJECTIONS", "Sec 3C Objections (21-day window)", 3, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 21, "NH Act Sec 3C(1)", "OBJECTIONS"),
        StageSpec("SEC3D_DECLARATION", "Sec 3D Declaration (Vesting)", 4, ("MINISTRY_DOLR", "STATE_REVENUE", "ADMIN"), 365, "NH Act Sec 3D", "DECLARATION"),
        StageSpec("SEC3G_AWARD", "Sec 3G Award Determination", 4, ("CALA", "ADMIN"), 180, "NH Act Sec 3G (r/w 1st Sch)", "AWARD"),
        StageSpec("SEC3H_DEPOSIT", "Sec 3H Deposit & Disbursement", 5, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 60, "NH Act Sec 3H(1)-(2)", "PAYMENT"),
        StageSpec("POSSESSION", "Sec 3E Possession Handover", 5, ("DISTRICT_COLLECTOR", "CALA", "ADMIN"), 60, "NH Act Sec 3E", "POSSESSION"),
        StageSpec("CLOSED", "Corridor Closed & Mutated", 5, ("STATE_REVENUE", "DISTRICT_COLLECTOR", "ADMIN"), None, "Mutation & Audit Closure", "CLOSED"),
    ],
    "RAILWAYS_ACT_1989": [
        StageSpec("PROPOSAL_SUBMITTED", "Proposal Submitted", 1, ("REQUIRING_BODY", "ADMIN"), 15, "Railways Act Chapter IV-A", "SUBMISSION"),
        StageSpec("SCRUTINY", "Railway Board & Eco Scrutiny", 1, ("MINISTRY_DOLR", "DISTRICT_COLLECTOR", "ADMIN"), 30, "DPR / PARIVESH Check", "SCRUTINY"),
        StageSpec("SEC20A_PRELIM", "Sec 20A Notification", 2, ("MINISTRY_DOLR", "DISTRICT_COLLECTOR", "ADMIN"), 30, "Railways Act Sec 20A", "PRELIMINARY"),
        StageSpec("SEC20D_OBJECTIONS", "Sec 20D Objections (30-day window)", 3, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 30, "Railways Act Sec 20D", "OBJECTIONS"),
        StageSpec("SEC20E_DECLARATION", "Sec 20E Declaration", 4, ("MINISTRY_DOLR", "STATE_REVENUE", "ADMIN"), 365, "Railways Act Sec 20E", "DECLARATION"),
        StageSpec("SEC20F_AWARD", "Sec 20F Award", 4, ("CALA", "ADMIN"), 365, "Railways Act Sec 20F", "AWARD"),
        StageSpec("SEC20H_DEPOSIT", "Sec 20H Deposit & Payment", 5, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 60, "Railways Act Sec 20H", "PAYMENT"),
        StageSpec("POSSESSION", "Sec 20I Possession Handover", 5, ("DISTRICT_COLLECTOR", "CALA", "ADMIN"), 60, "Railways Act Sec 20I", "POSSESSION"),
        StageSpec("CLOSED", "Acquisition Closed", 5, ("STATE_REVENUE", "DISTRICT_COLLECTOR", "ADMIN"), None, "Mutation & Audit Closure", "CLOSED"),
    ],
    "STATE_ACT": [
        StageSpec("PROPOSAL_SUBMITTED", "Proposal Submitted", 1, ("REQUIRING_BODY", "ADMIN"), 15, "State LA Requisition", "SUBMISSION"),
        StageSpec("SCRUTINY", "Collector Scrutiny", 1, ("DISTRICT_COLLECTOR", "STATE_REVENUE", "ADMIN"), 30, "State Rules", "SCRUTINY"),
        StageSpec("PRELIM_NOTICE", "Preliminary Notice", 2, ("DISTRICT_COLLECTOR", "STATE_REVENUE", "ADMIN"), 60, "State LA Act", "PRELIMINARY"),
        StageSpec("OBJECTIONS", "Objection Hearing", 3, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 30, "State LA Act", "OBJECTIONS"),
        StageSpec("DECLARATION", "Final Declaration", 4, ("STATE_REVENUE", "ADMIN"), 180, "State LA Act", "DECLARATION"),
        StageSpec("AWARD", "Award Declaration", 4, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 180, "State LA Act", "AWARD"),
        StageSpec("PAYMENT", "Compensation Deposit", 5, ("CALA", "DISTRICT_COLLECTOR", "ADMIN"), 60, "State Treasury", "PAYMENT"),
        StageSpec("POSSESSION", "Possession Handover", 5, ("DISTRICT_COLLECTOR", "CALA", "ADMIN"), 30, "State Rules", "POSSESSION"),
        StageSpec("CLOSED", "Closed", 5, ("STATE_REVENUE", "DISTRICT_COLLECTOR", "ADMIN"), None, "Closure", "CLOSED"),
    ],
}


def normalize_act(act: str) -> str:
    s = (act or "").strip().upper().replace(" ", "_")
    if "NH" in s or "HIGHWAY" in s:
        return "NH_ACT_1956"
    if "RAIL" in s or "DFCC" in s:
        return "RAILWAYS_ACT_1989"
    if "STATE" in s:
        return "STATE_ACT"
    return "RFCTLARR_2013"


def get_stages(statutory_act: str) -> List[StageSpec]:
    return WORKFLOW_DEFINITIONS[normalize_act(statutory_act)]


def find_stage_index(stages: List[StageSpec], stage_code: str) -> int:
    for idx, st in enumerate(stages):
        if st.code == stage_code:
            return idx
    return -1


def generate_docket_id(sector: str) -> str:
    # Collision-proof docket ID using year, sector code, and 8-char random hex UUID suffix.
    sec_tag = (sector or "GEN").upper().replace("_", "")[:4]
    year = datetime.now(timezone.utc).year
    return f"REQ-{year}-{sec_tag}-{uuid.uuid4().hex[:8].upper()}"


def compute_docket_sha256(proposal: Proposal, extra: str = "") -> str:
    raw = "|".join(
        [
            proposal.docket_id,
            proposal.project_name,
            proposal.sector,
            proposal.statutory_act,
            proposal.state,
            proposal.district,
            proposal.current_stage,
            proposal.status,
            f"{proposal.target_area_ha:.4f}",
            f"{proposal.budget_cr:.4f}",
            extra,
        ]
    )
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def transition_proposal(
    db: Session,
    proposal: Proposal,
    *,
    action: str,  # APPROVE | SEND_BACK | REJECT
    actor: User,
    remarks: str,
    target_gate: Optional[int] = None,
    ip_address: Optional[str] = None,
) -> Proposal:
    action_up = action.strip().upper()
    if action_up not in ("APPROVE", "SEND_BACK", "REJECT"):
        raise ValueError("action must be APPROVE, SEND_BACK, or REJECT.")

    if action_up in ("SEND_BACK", "REJECT") and len((remarks or "").strip()) < 5:
        raise ValueError("A substantive reason (min 5 characters) is required for SEND_BACK or REJECT.")

    if proposal.status in ("REJECTED", "CLOSED"):
        raise ValueError(f"Proposal is already {proposal.status} and cannot transition.")

    stages = get_stages(proposal.statutory_act)
    cur_idx = find_stage_index(stages, proposal.current_stage)
    if cur_idx < 0:
        raise ValueError(f"Unknown current stage '{proposal.current_stage}' for act '{proposal.statutory_act}'.")

    cur_spec = stages[cur_idx]

    # Enforce strict sequential advancement: cannot skip gates!
    if target_gate is not None and action_up == "APPROVE":
        if target_gate > cur_spec.gate_number + 1 or target_gate < cur_spec.gate_number:
            raise ValueError(
                f"Gate skipping blocked: docket is at Gate {cur_spec.gate_number} ({cur_spec.code}); "
                f"cannot jump directly to Gate {target_gate}."
            )

    # Role permission check for current stage (ADMIN bypasses)
    if actor.role != "ADMIN" and actor.role not in cur_spec.allowed_roles:
        raise PermissionError(
            f"Role '{actor.role}' cannot act on stage '{cur_spec.code}'. Allowed: {', '.join(cur_spec.allowed_roles)}."
        )

    from_stage = proposal.current_stage
    now = datetime.now(timezone.utc)

    if action_up == "APPROVE":
        if cur_idx >= len(stages) - 1:
            raise ValueError("Proposal is already at the final stage.")
        next_spec = stages[cur_idx + 1]
        blockers = lifecycle.stage_blockers(db, proposal, cur_spec, next_spec)
        if blockers:
            raise ValueError(" ".join(blockers))
        if cur_spec.kind == "SCRUTINY":
            lifecycle.ensure_project(db, proposal)
        proposal.current_stage = next_spec.code
        proposal.current_gate = next_spec.gate_number
        proposal.status = "CLOSED" if next_spec.code == "CLOSED" else "IN_PROGRESS"
        proposal.stage_deadline_at = lifecycle.stage_deadline(db, proposal, next_spec, now)
    elif action_up == "SEND_BACK":
        if cur_idx == 0:
            raise ValueError("Cannot send back from the initial submission stage.")
        prev_spec = stages[cur_idx - 1]
        proposal.current_stage = prev_spec.code
        proposal.current_gate = prev_spec.gate_number
        proposal.status = "SENT_BACK"
        proposal.stage_deadline_at = lifecycle.stage_deadline(db, proposal, prev_spec, now)
    else:  # REJECT
        proposal.status = "REJECTED"
        proposal.stage_deadline_at = None
    lifecycle.sync_project_status(db, proposal)

    proposal.updated_at = now
    proposal.docket_sha256 = compute_docket_sha256(proposal, extra=f"{action_up}|{remarks}|{now.isoformat()}")

    hist = ProposalStageHistory(
        proposal_id=proposal.id,
        from_stage=from_stage,
        to_stage=proposal.current_stage,
        action=action_up,
        actor_user_id=actor.id,
        actor_name=actor.full_name,
        actor_role=actor.role,
        remarks=remarks.strip(),
        event_sha256=proposal.docket_sha256,
        created_at=now,
    )
    db.add(hist)

    append_audit_event(
        db,
        actor_user_id=actor.id,
        actor_email=actor.email,
        actor_role=actor.role,
        action=f"PROPOSAL_{action_up}",
        entity_type="PROPOSAL",
        entity_id=proposal.docket_id,
        ip_address=ip_address,
        details={
            "from_stage": from_stage,
            "to_stage": proposal.current_stage,
            "status": proposal.status,
            "statutory_act": proposal.statutory_act,
            "remarks": remarks.strip(),
            "docket_sha256": proposal.docket_sha256,
        },
    )
    db.commit()
    db.refresh(proposal)
    return proposal
