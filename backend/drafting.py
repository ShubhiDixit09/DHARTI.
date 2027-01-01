"""Petition drafts for one parcel, filled from the records.

A draft states only what the database holds or the user typed. Anything else is left as a [blank] to
fill in, so that no invented fact can reach a court or an authority. Nothing typed here is stored.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend.assistant import money as _rupees
from backend.db.models import CourtStay, Parcel, ParcelOwner, Project, Proposal, User
from backend.db.session import get_db
from backend.lifecycle import ACT_RULES, IST, active_award, add_months, as_utc, latest_notification
from backend.security import PERSONAL_DATA_ROLES, enforce_jurisdiction, get_optional_user

router = APIRouter(prefix="/api", tags=["drafting"])


@dataclass(frozen=True)
class Provisions:
    act: str
    notice: str
    objection: str
    enhancement: str
    enhancement_forum: str
    apportionment: str
    apportionment_forum: str
    possession: str


ARBITRATOR = "the Arbitrator appointed by the Central Government"
CIVIL_COURT = "the principal civil court of original jurisdiction"
PROVISIONS: Dict[str, Provisions] = {
    "RFCTLARR_2013": Provisions(
        "Right to Fair Compensation and Transparency in Land Acquisition, Rehabilitation and Resettlement Act, 2013",
        "Section 11(1)", "Section 15(1)",
        "Section 64(1)", "the Collector, for reference to the Land Acquisition, Rehabilitation and Resettlement Authority",
        "Section 76", "the Land Acquisition, Rehabilitation and Resettlement Authority", "Section 38(1)",
    ),
    "NH_ACT_1956": Provisions(
        "National Highways Act, 1956", "Section 3A(1)", "Section 3C(1)",
        "Section 3G(5)", ARBITRATOR, "Section 3H(4)", CIVIL_COURT, "Sections 3E and 3H(1)",
    ),
    "RAILWAYS_ACT_1989": Provisions(
        "Railways Act, 1989", "Section 20A(1)", "Section 20D(1)",
        "Section 20F(6)", ARBITRATOR, "Section 20H(4)", CIVIL_COURT, "Sections 20H(1) and 20-I",
    ),
    "STATE_ACT": Provisions(
        "[name of the State Act]", "[section]", "[section]", "[section]", "[the reference authority under the State Act]",
        "[section]", "[the authority or court under the State Act]", "[section]",
    ),
}
Document = Literal["OBJECTION", "ENHANCEMENT", "WRIT", "APPORTIONMENT", "RTI"]
NOTICE = (
    "Drafting aid only, not legal advice. Have every filing and time limit checked by the District Legal "
    "Services Authority or a lawyer."
)


class DraftRequest(BaseModel):
    parcel_code: str = Field(min_length=1, max_length=64)
    document: Document
    petitioner: str = Field(default="", max_length=255)
    claim_rate_sqm: Optional[float] = Field(default=None, gt=0, allow_inf_nan=False)
    assets: str = Field(default="", max_length=1000)
    grounds: str = Field(default="", max_length=4000)


def _day(value: Optional[datetime]) -> Optional[str]:
    return as_utc(value).astimezone(IST).strftime("%d-%m-%Y") if value else None


def _check(label: str, ok: Optional[bool], detail: str) -> Dict[str, Any]:
    """ok is None when the records cannot answer, so that a person looks."""
    return {"label": label, "ok": ok, "detail": detail}


def _window(label: str, end: datetime, now: datetime, note: str = "") -> Dict[str, Any]:
    days = (as_utc(end).astimezone(IST).date() - now.astimezone(IST).date()).days
    state = f"{days} day(s) left" if days >= 0 else f"ended {-days} day(s) ago"
    return _check(label, days >= 0, f"Until {_day(end)}: {state}.{note}")


@router.post("/drafts")
def draft(payload: DraftRequest, user: Optional[User] = Depends(get_optional_user), db: Session = Depends(get_db)):
    parcel = db.query(Parcel).filter(Parcel.parcel_code == payload.parcel_code).first()
    if not parcel:
        raise HTTPException(status_code=404, detail="Parcel not found.")
    project = db.get(Project, parcel.project_id)
    if user:
        enforce_jurisdiction(user, state=project.state, district=project.district, project_id=project.project_id)
    proposal = db.query(Proposal).filter(Proposal.project_id == project.project_id).order_by(Proposal.id.desc()).first()
    act = proposal.statutory_act if proposal else project.statutory_act
    law = PROVISIONS[act]
    now = datetime.now(timezone.utc)
    notice = latest_notification(db, project.project_id, "PRELIMINARY")
    award = active_award(db, parcel.id)
    stays = (
        db.query(CourtStay)
        .filter(
            CourtStay.project_id == project.project_id,
            CourtStay.vacated_at.is_(None),
            or_(CourtStay.parcel_id == parcel.id, CourtStay.parcel_id.is_(None)),
        )
        .all()
    )
    owners: List[str] = []
    if user and user.role in PERSONAL_DATA_ROLES:
        owners = [o.owner_name for o in db.query(ParcelOwner).filter(ParcelOwner.parcel_id == parcel.id).order_by(ParcelOwner.id)]

    area = parcel.ror_area_sqm or parcel.polygon_area_sqm
    awarded_rate = award.base_land_value_inr / area if award and area else None
    unpaid = max(parcel.sanctioned_amount_inr - parcel.disbursed_amount_inr, 0)
    survey = parcel.survey_number + (f" ({parcel.sub_division})" if parcel.sub_division else "")
    place = ", ".join(
        part for part in (
            parcel.village if "village" in parcel.village.lower() else parcel.village and f"{parcel.village} Village", parcel.taluk and f"{parcel.taluk} Taluk",
            f"{parcel.district} District", parcel.state,
        ) if part
    )
    land = (
        f"Survey No. {survey}"
        + (f" (ULPIN {parcel.ulpin})" if parcel.ulpin else "")
        + f", measuring {area:,.0f} sq. m, at {place}"
    )
    petitioner = payload.petitioner.strip() or "[your full name and address]"
    grounds = payload.grounds.strip() or "[state your grounds]"
    assets = payload.assets.strip() or "[list the trees, wells and buildings on the land]"
    claim = f"{_rupees(payload.claim_rate_sqm)} per sq. m" if payload.claim_rate_sqm else "[the rate you claim] per sq. m"
    notice_text = (
        f"Notification No. {notice.notification_ref} dated {_day(notice.published_at)}"
        if notice else "Notification No. [number] dated [date]"
    )
    award_text = (
        f"Award No. {award.award_ref} dated {_day(award.declared_at)}" if award else "Award No. [number] dated [date]"
    )
    today = now.astimezone(IST).strftime("%d-%m-%Y")
    authority = f"The Competent Authority for Land Acquisition, {project.district} District"

    head = f"IN THE MATTER OF: {project.project_name}\n\n{petitioner}\n... {{role}}\n\nVERSUS\n\n1. {authority}\n2. {project.requiring_body}\n... RESPONDENTS\n"
    sign = (
        f"\nPLACE: [place]\nDATE: {today}\n\n[signature]\n{{role}}\n\n"
        "VERIFICATION\nI, the {role_lower}, declare that the statements above are true to my knowledge and belief.\n\n[signature]"
    )
    checks: List[Dict[str, Any]] = []
    limits: List[Dict[str, Any]] = []

    if payload.document == "OBJECTION":
        role = "OBJECTOR"
        title = f"Objection under {law.objection}"
        body = (
            f"BEFORE {authority.upper()}\n\nOBJECTION UNDER {law.objection.upper()} OF THE {law.act.upper()}\n\n{head}\n"
            f"1. The Objector is interested in the land bearing {land}.\n\n"
            f"2. The land is proposed to be acquired by {notice_text}, published under {law.notice} of the Act.\n\n"
            f"3. The Objector objects on these grounds:\n{grounds}\n\n"
            "PRAYER\nThe Objector asks that:\n(a) a personal hearing be given before any order is made; and\n"
            f"(b) the land bearing Survey No. {survey} be left out of the acquisition.\n"
        )
        checks.append(
            _window("Time to object", notice.objection_deadline_at, now)
            if notice and notice.objection_deadline_at
            else _check("Time to object", None, "No preliminary notification is recorded, so the last date is not known.")
        )
        if act != "STATE_ACT":
            days = ACT_RULES[act].objection_days
            limits.append({"section": law.objection, "text": f"Objections within {days} days of publication"})
        if parcel.is_multi_crop_irrigated and act == "RFCTLARR_2013":
            checks.append(_check("Multi-crop land", True, "Recorded as irrigated multi-crop land. Section 10 limits its acquisition; you can add this ground."))

    elif payload.document == "ENHANCEMENT":
        role = "APPLICANT"
        title = f"Application for higher compensation under {law.enhancement}"
        figures = (
            f"   Market value of the land: {_rupees(award.base_land_value_inr)}"
            f" ({_rupees(awarded_rate)} per sq. m)\n"
            f"   Value after the multiplication factor: {_rupees(award.multiplied_land_value_inr)}\n"
            f"   Trees, wells and buildings: {_rupees(award.assets_value_inr)}\n"
            f"   Solatium: {_rupees(award.solatium_inr)}\n"
            f"   Total award: {_rupees(award.total_award_inr)}\n"
            if award else "   [figures from the award]\n"
        )
        body = (
            f"BEFORE {law.enhancement_forum.upper()}\n\nAPPLICATION UNDER {law.enhancement.upper()} OF THE {law.act.upper()}\n\n{head}\n"
            f"1. The Applicant is interested in the land bearing {land}.\n\n"
            f"2. Compensation was determined by {award_text}:\n{figures}\n"
            f"3. The Applicant does not accept this amount and claims a market value of {claim}.\n\n"
            f"4. Property on the land: {assets}\n\n5. Grounds:\n{grounds}\n\n"
            "PRAYER\nThe Applicant asks that the compensation be determined again on the market value claimed above, "
            "with the solatium and interest that follow from it.\n"
        )
        if not award:
            checks.append(_check("Award", False, "No award is recorded for this parcel, so there is nothing to challenge yet."))
        elif act == "RFCTLARR_2013":
            declared = as_utc(award.declared_at)
            checks.append(_window("Time to apply, if you were present at the award", declared + timedelta(weeks=6), now))
            checks.append(_window(
                "Time to apply, otherwise", add_months(declared, 6), now,
                " If six weeks from your Section 21 notice end sooner, that date applies.",
            ))
            limits.append({"section": "Section 64(2)", "text": "Six weeks or six months as above; the Collector may accept a late application for up to one more year for good cause"})
        else:
            checks.append(_check("Time to apply", None, "Ask a lawyer about the time limit for arbitration."))
        if award and payload.claim_rate_sqm:
            higher = payload.claim_rate_sqm > awarded_rate
            checks.append(_check("Rate claimed", higher, f"The award uses {_rupees(awarded_rate)} per sq. m." + ("" if higher else " Your claim is not higher.")))

    elif payload.document == "WRIT":
        role = "PETITIONER"
        title = "Writ petition under Article 226"
        stay_text = "; ".join(f"{s.case_ref}, {s.court_name}" for s in stays)
        body = (
            f"IN THE HIGH COURT OF [name of the High Court]\n\nWRIT PETITION NO. [number] OF [year]\n"
            f"(Under Article 226 of the Constitution of India)\n\n{head}\n"
            f"1. The Petitioner is interested in the land bearing {land}.\n\n"
            f"2. The land is under acquisition for {project.project_name} by {notice_text}.\n\n"
            f"3. As recorded on {today}, compensation of {_rupees(parcel.sanctioned_amount_inr)} is sanctioned and "
            f"{_rupees(parcel.disbursed_amount_inr)} is paid.\n\n"
            f"4. {law.possession} of the {law.act} govern taking possession of the land after the amount due is paid or deposited.\n\n"
            + (f"5. Stay orders already in force: {stay_text}.\n\n6." if stays else "5.")
            + f" Grounds:\n{grounds}\n\n"
            "PRAYER\nThe Petitioner asks this Court to:\n(a) call for the records of the acquisition;\n"
            "(b) direct the Respondents to follow the Act before taking possession; and\n"
            "(c) until then, restrain the Respondents from taking possession of the land.\n"
        )
        checks.append(
            _check("Unpaid compensation", unpaid > 0, f"{_rupees(unpaid)} of the sanctioned amount is unpaid.")
            if parcel.sanctioned_amount_inr > 0
            else _check("Unpaid compensation", None, "No compensation is sanctioned for this parcel yet.")
        )
        taken = parcel.possession_status == "HANDED_OVER"
        checks.append(_check("Possession", not taken, "Possession is already recorded as taken." if taken else "Possession is not recorded as taken."))
        checks.append(_check("Existing stay", None if stays else True, f"Already in force: {stay_text}." if stays else "No stay is in force on this parcel."))
        limits.append({"section": "Article 226", "text": "No fixed limit, but courts may refuse a late petition"})

    elif payload.document == "APPORTIONMENT":
        role = "APPLICANT"
        title = f"Reference of a dispute over shares under {law.apportionment}"
        body = (
            f"BEFORE {authority.upper()}\n\nAPPLICATION UNDER {law.apportionment.upper()} OF THE {law.act.upper()}\n\n{head}\n"
            f"1. The Applicant is interested in the compensation for the land bearing {land}.\n\n"
            f"2. The amount sanctioned is {_rupees(parcel.sanctioned_amount_inr)}, of which {_rupees(parcel.disbursed_amount_inr)} is paid.\n\n"
            f"3. The persons interested disagree about their shares:\n{grounds}\n\n"
            f"PRAYER\nThe Applicant asks that the dispute be referred to {law.apportionment_forum}, and that the disputed "
            "amount not be paid out until it is decided.\n"
        )
        checks.append(_check("Amount in dispute", unpaid > 0 if parcel.sanctioned_amount_inr > 0 else None, f"{_rupees(unpaid)} is still unpaid."))

    else:
        role = "APPLICANT"
        title = "Application under the Right to Information Act"
        items = [f"The Social Impact Assessment report, if one was made, for {project.project_name}." if act == "RFCTLARR_2013" else None,
                 f"The preliminary notification ({notice_text}) and proof of its publication.",
                 f"The award and its calculation sheet for Survey No. {survey} ({award_text}).",
                 f"The joint measurement record for Survey No. {survey}, with the valuation of trees, wells and buildings.",
                 "The record of payments made for this land, with dates."]
        listed = "\n".join(f"{i}. {text}" for i, text in enumerate([t for t in items if t], start=1))
        body = (
            "APPLICATION UNDER SECTION 6(1) OF THE RIGHT TO INFORMATION ACT, 2005\n\n"
            f"TO\nThe Public Information Officer\nOffice of {authority}\n\nFROM\n{petitioner}\n\n"
            f"SUBJECT: Records of the land bearing {land}\n\nPlease give certified copies of:\n{listed}\n\n"
            "The application fee is enclosed as the rules require.\n"
        )
        sign = f"\nPLACE: [place]\nDATE: {today}\n\n[signature]\nAPPLICANT"
        limits.append({"section": "RTI Act, Section 7(1)", "text": "The office must reply within 30 days"})

    text = (body + sign).replace("{role_lower}", role.lower()).replace("{role}", role)
    # Brackets in names or in what the user typed are not blanks.
    own = text
    for value in (project.project_name, payload.petitioner.strip(), payload.assets.strip(), payload.grounds.strip()):
        own = own.replace(value, "") if value else own
    blanks = re.findall(r"\[([^\]]+)\]", own)
    checks.append(_check("Blanks to fill in", None if blanks else True, "; ".join(dict.fromkeys(blanks)) or "None."))
    return {
        "title": title,
        "text": text,
        "checks": checks,
        "provisions": [
            {"section": section, "text": text_}
            for section, text_ in (
                (law.notice, "Preliminary notification"), (law.objection, "Objections and hearing"),
                (law.enhancement, f"Higher compensation, before {law.enhancement_forum}"),
                (law.apportionment, f"Disputes over shares, before {law.apportionment_forum}"),
                (law.possession, "Possession after payment or deposit"),
            )
        ] + limits,
        "facts": {
            "act": law.act,
            "project_name": project.project_name,
            "survey_number": survey,
            "ulpin": parcel.ulpin,
            "area_sqm": area,
            "respondent": authority,
            "awarded_rate_sqm": round(awarded_rate, 2) if awarded_rate else None,
            "owners": owners,
            "notification": notice_text if notice else None,
            "award": award_text if award else None,
            "court_stays": [s.case_ref for s in stays],
            "is_synthetic": parcel.is_synthetic,
        },
        "disclaimer": NOTICE,
    }
