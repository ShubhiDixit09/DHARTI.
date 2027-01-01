"""Answers questions from the database, on the website and on WhatsApp.

Anyone gets what the public land status page shows: no names, phone numbers or bank details.
Signed-in officers also get deadlines, blockers, delay risks and alerts of their own area.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.alerts import send_queued
from backend.config import settings
from backend.db.models import Alert, CitizenGrievance, InboundMessage, NotificationQueue, Parcel, Project, Proposal, User
from backend.db.session import get_db
from backend.forecast import RISK_ORDER, forecast, stage_durations
from backend.grievance_api import normalize_phone
from backend.lifecycle import IST, as_utc, stage_blockers
from backend.security import PERSONAL_DATA_ROLES, check_jurisdiction, get_optional_user, jurisdiction_clause
from backend.workflow import find_stage_index, get_stages

router = APIRouter(prefix="/api", tags=["assistant"])

GRIEVANCE_REF = re.compile(r"GRV-\d{4}-[0-9A-F]{8}", re.I)
SURVEY_NUMBER = re.compile(r"\d+[0-9A-Za-z]*(?:/[0-9A-Za-z]+)*")
MAX_MATCHES = 5
STATE_HI = {
    "Candidate": "प्रस्तावित", "Notified": "अधिसूचित", "UnderObjection": "आपत्ति विचाराधीन", "Declared": "घोषणा प्रकाशित",
    "Awarded": "अवार्ड पारित", "PossessionHandedOver": "कब्जा दिया गया", "ConstructionReady": "कब्जा दिया गया",
    "InjunctionImposed": "न्यायालय स्थगन", "Quarantined": "रिकॉर्ड की जाँच जारी", "Excluded": "अधिग्रहण से बाहर",
}
GRIEVANCE_HI = {"OPEN": "प्राप्त हुई", "IN_PROGRESS": "कार्यवाही जारी", "RESOLVED": "निपटाई गई"}
HELP = (
    "अपना सर्वे नंबर लिखें (जैसे 118/2A) या शिकायत की संदर्भ संख्या (GRV-...)।\n"
    "Send your survey number (for example 118/2A) or your grievance reference (GRV-...)."
)


def money(value: float) -> str:
    """Rupees with Indian digit grouping."""
    digits = str(int(round(value)))
    head, tail = digits[:-3], digits[-3:]
    groups = []
    while head:
        groups.insert(0, head[-2:])
        head = head[:-2]
    return "₹" + ",".join([*groups, tail])


def _parcel_text(p: Parcel, project_name: str) -> str:
    lines = [
        f"सर्वे नं. {p.survey_number}, {project_name}",
        f"स्थिति (Status): {STATE_HI.get(p.state_status, p.state_status)}",
        f"अधिग्रहित क्षेत्र (Area): {p.ror_area_sqm or p.polygon_area_sqm:,.0f} sq m",
    ]
    if p.sanctioned_amount_inr > 0:
        lines.append(f"मुआवजा (Compensation): {money(p.sanctioned_amount_inr)}, भुगतान (Paid): {money(p.disbursed_amount_inr)}")
    else:
        lines.append("मुआवजा (Compensation): अभी दर्ज नहीं (Not recorded yet)")
    if p.has_court_stay:
        lines.append("इस भूमि पर न्यायालय का स्थगन है (Court stay in force)")
    return "\n".join(lines)


def answer(db: Session, text: str, phone: Optional[str] = None) -> Dict[str, Any]:
    ref = GRIEVANCE_REF.search(text)
    if ref:
        item = (
            db.query(CitizenGrievance)
            .filter(CitizenGrievance.grievance_ref == ref.group().upper(), CitizenGrievance.phone == phone)
            .first()
            if phone
            else None
        )
        if not item:
            return {
                "found": False,
                "reply": "शिकायत देखने के लिए वही मोबाइल नंबर चाहिए जिससे वह दर्ज हुई थी। किसान सेवा पोर्टल पर देखें।\n"
                "A grievance can only be seen with the phone number it was filed with. Use the Kisan Seva portal.",
            }
        reply = f"{item.grievance_ref}: {GRIEVANCE_HI[item.status]} ({item.status.replace('_', ' ').lower()})"
        if item.reply:
            reply += f"\nउत्तर (Reply): {item.reply}"
        else:
            reply += f"\nउत्तर की लक्ष्य तिथि (Reply due): {as_utc(item.due_at).astimezone(IST).date()}"
        return {"found": True, "reply": reply}

    numbers = {n.upper() for n in SURVEY_NUMBER.findall(text)}
    if not numbers:
        return {"found": False, "reply": HELP}
    numbers |= {n.lower() for n in numbers}
    rows = (
        db.query(Parcel, Project.project_name)
        .join(Project, Project.project_id == Parcel.project_id)
        .filter(Parcel.survey_number.in_(numbers))
        .order_by(Project.is_synthetic, Parcel.id)
        .limit(MAX_MATCHES + 1)
        .all()
    )
    if not rows:
        return {"found": False, "reply": f"यह सर्वे नंबर किसी परियोजना में दर्ज नहीं है। (No project has this survey number.)\n{HELP}"}
    reply = "\n\n".join(_parcel_text(p, name) for p, name in rows[:MAX_MATCHES])
    if len(rows) > MAX_MATCHES:
        reply += "\n\nऔर भी परिणाम हैं। किसान सेवा पोर्टल पर अपनी परियोजना चुनें। (More results: choose your project on the portal.)"
    return {"found": True, "reply": reply}


# ---------------------------------------------------------------------------
# Questions about projects
# ---------------------------------------------------------------------------

CASE_ROLES = PERSONAL_DATA_ROLES + ("REQUIRING_BODY",)
RISK_WORDS = re.compile(r"\b(risks?|late|delay(s|ed)?|overdue)\b|देरी|विलंब|जोखिम", re.I)
ALERT_WORDS = re.compile(r"\balerts?\b|अलर्ट|चेतावनी", re.I)
PROJECT_WORDS = re.compile(
    r"\b(project|status|stage|progress|block(ed|ing|s|ers?)?|stuck|pending|next|deadline|due|paid|unpaid|payments?|disburse\w*"
    r"|parcels?|stays?|forecast|finish)\b|परियोजना|स्थिति|चरण|भुगतान|बाकी|रुका",
    re.I,
)
SURVEY_WORDS = re.compile(r"\b(survey|sy|khasra|gat)\b|सर्वे|खसरा|\d+/\d", re.I)
# Words found in many project names, which cannot tell one project from another
COMMON_WORDS = {"project", "phase", "package", "road", "highway", "corridor", "national", "land", "acquisition", "railway", "line", "state", "district"}


def _words(text: str) -> set[str]:
    return {w for w in re.findall(r"\w+", text.lower()) if len(w) > 2} - COMMON_WORDS


def _named_project(db: Session, text: str) -> Optional[Project]:
    """The project whose id or name is in the question. Two equally good matches give none."""
    lowered, asked = text.lower(), _words(text)
    scores: Dict[str, int] = {}
    for project_id, name in db.query(Project.project_id, Project.project_name):
        if project_id.lower() in lowered or name.lower() in lowered:
            return db.get(Project, project_id)
        common = len(_words(name) & asked)
        if common >= 2:
            scores[project_id] = common
    best = [pid for pid, score in scores.items() if score == max(scores.values())]
    return db.get(Project, best[0]) if len(best) == 1 else None


def _project_text(db: Session, project: Project, user: Optional[User]) -> str:
    parcels = (
        db.query(
            Parcel.state_status, func.count(Parcel.id), func.sum(Parcel.sanctioned_amount_inr), func.sum(Parcel.disbursed_amount_inr)
        )
        .filter(Parcel.project_id == project.project_id)
        .group_by(Parcel.state_status)
        .all()
    )
    stayed = db.query(Parcel).filter(Parcel.project_id == project.project_id, Parcel.has_court_stay.is_(True)).count()
    proposal = db.query(Proposal).filter(Proposal.project_id == project.project_id).order_by(Proposal.id.desc()).first()
    lines = [project.project_name + (" (example data)" if project.is_synthetic else "")]
    if proposal:
        stages = get_stages(proposal.statutory_act)
        index = find_stage_index(stages, proposal.current_stage)
        lines.append(f"चरण (Stage): {stages[index].label}, {proposal.status.replace('_', ' ').lower()}")
    if parcels:
        counts = ", ".join(f"{count} {status}" for status, count, _, _ in parcels)
        lines.append(f"भूखंड (Parcels): {sum(r[1] for r in parcels)} ({counts})")
        lines.append(f"मुआवजा (Compensation): {money(sum(r[2] or 0 for r in parcels))}, भुगतान (Paid): {money(sum(r[3] or 0 for r in parcels))}")
        lines.append(f"न्यायालय स्थगन (Parcels under a court stay): {stayed}")
    else:
        lines.append("अभी कोई भूखंड दर्ज नहीं (No parcels recorded yet)")
    may_see_case = user and user.role in CASE_ROLES and check_jurisdiction(
        user, state=project.state, district=project.district, project_id=project.project_id
    )
    if proposal and may_see_case and proposal.status not in ("CLOSED", "REJECTED"):
        if proposal.stage_deadline_at:
            lines.append(f"अंतिम तिथि (Due): {as_utc(proposal.stage_deadline_at).astimezone(IST).date()}")
        following = stages[index + 1] if index + 1 < len(stages) else None
        blockers = stage_blockers(db, proposal, stages[index], following) if following else []
        lines.append("अगले चरण से पहले (Needed before the next stage):" if blockers else "अगले चरण के लिए तैयार (Ready for the next stage)")
        lines += [f"- {text}" for text in blockers]
        view = forecast(db, proposal, stage_durations(db))
        lines.append(f"देरी का जोखिम (Delay risk): {view['risk']}. {' '.join(view['reasons'])}")
    return "\n".join(lines)


def _risks(db: Session, user: User) -> str:
    durations = stage_durations(db)
    cases = db.query(Proposal).filter(
        Proposal.status.in_(("IN_PROGRESS", "SENT_BACK")),
        jurisdiction_clause(user, state=Proposal.state, district=Proposal.district, project_id=Proposal.project_id),
    ).order_by(Proposal.id.desc()).limit(200)
    views = [v for v in (forecast(db, p, durations) for p in cases) if v["risk"] != "LOW"]
    if not views:
        return "आपके क्षेत्र में देरी के जोखिम वाला कोई मामला नहीं है। (No case in your area is at risk of delay.)"
    views.sort(key=lambda v: (RISK_ORDER[v["risk"]], v["legal_limit"] or "9999"))
    lines = [f"देरी के जोखिम वाले मामले (Cases at risk of delay): {len(views)}"]
    lines += [f"{v['risk']}: {v['project_name']}, {v['stage_label']}. {' '.join(v['reasons'])}" for v in views[:MAX_MATCHES]]
    return "\n".join(lines)


def _alerts(db: Session, user: User, project_id: Optional[str]) -> str:
    q = db.query(Alert).filter(
        Alert.status == "OPEN",
        jurisdiction_clause(user, state=Alert.state, district=Alert.district, project_id=Alert.project_id),
    )
    if project_id:
        q = q.filter(Alert.project_id == project_id)
    total = q.count()
    lines = [f"खुले अलर्ट (Open alerts): {total}"]
    lines += [f"{a.severity}: {a.title}" for a in q.order_by(Alert.created_at.desc()).limit(MAX_MATCHES)]
    return "\n".join(lines)


def answer_project(
    db: Session, text: str, user: Optional[User], project_id: Optional[str], named_only: bool = False
) -> Optional[Dict[str, Any]]:
    """project_id is the project open on the screen. None means the question is not about projects."""
    named = _named_project(db, text)
    if not named and named_only:
        return None
    if not named and (ALERT_WORDS.search(text) or (RISK_WORDS.search(text) and not project_id)):
        if not user or user.role not in PERSONAL_DATA_ROLES:
            return {
                "found": False,
                "needs_login": True,
                "reply": "यह जानकारी अधिकारियों के लिए है। कृपया साइन इन करें या परियोजना का नाम लिखें।\n"
                "This is for officers. Sign in, or name a project to see its public status.",
            }
        return {"found": True, "reply": _alerts(db, user, project_id) if ALERT_WORDS.search(text) else _risks(db, user)}
    if not named and project_id and (PROJECT_WORDS.search(text) or RISK_WORDS.search(text)):
        named = db.get(Project, project_id)
    if not named:
        return None
    return {"found": True, "project_id": named.project_id, "reply": _project_text(db, named, user)}


# Short general answers, used only when the question is not about a record
GUIDE = [(re.compile(words, re.I), meaning) for words, meaning in (
    (r"solatium|सोलेशियम|तोषण", "Solatium is an extra sum equal to 100% of the compensation, added to the award "
     "(RFCTLARR Act, Section 30(1)). It also applies to highway and railway land."),
    (r"multipl|गुणक", "In rural areas the market value is multiplied by a factor from 1 to 2 that the State sets "
     "(RFCTLARR Act, First Schedule)."),
    (r"object|आपत्ति", "Objections must be filed within 60 days of publication under the RFCTLARR Act (Section 15), 21 days under the "
     "National Highways Act (Section 3C) and 30 days under the Railways Act (Section 20D). NyayaBot can prepare a draft."),
    (r"possession|कब्जा", "Possession may be taken only after the compensation is paid or deposited: RFCTLARR Act Section 38, "
     "National Highways Act Sections 3E and 3H, Railways Act Sections 20H and 20-I."),
    (r"compensation|market value|मुआवजा", "Compensation is the market value of the land, multiplied in rural areas, plus trees, wells and "
     "buildings, plus 100% solatium. Send your survey number to see what is recorded for your land."),
)]


class Question(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    project_id: Optional[str] = Field(default=None, max_length=64)


@router.post("/assistant/ask")
def ask(payload: Question, user: Optional[User] = Depends(get_optional_user), db: Session = Depends(get_db)):
    text = payload.text
    if GRIEVANCE_REF.search(text):
        return answer(db, text)
    # "44" in "NH-44" is not a survey number, so a named project comes before a bare number.
    about_parcel = SURVEY_WORDS.search(text)
    project = None if about_parcel else answer_project(db, text, user, None, named_only=True)
    if project:
        return project
    parcel = answer(db, text)
    if parcel["found"]:
        return parcel
    found = answer_project(db, text, user, payload.project_id)
    if found or about_parcel:
        return found or parcel
    for words, meaning in GUIDE:
        if words.search(text):
            return {"found": True, "general": True, "reply": f"{meaning}\nयह सामान्य जानकारी है, कानूनी सलाह नहीं। (General information, not legal advice.)"}
    return {"found": False, "reply": f"{HELP}\nOr name a project to see its status."}


# ---------------------------------------------------------------------------
# WhatsApp Business Platform (Meta Cloud API) webhook
# ---------------------------------------------------------------------------

@router.get("/whatsapp/webhook", response_class=PlainTextResponse)
def verify_webhook(
    mode: str = Query(default="", alias="hub.mode"),
    token: str = Query(default="", alias="hub.verify_token"),
    challenge: str = Query(default="", alias="hub.challenge"),
):
    expected = settings.whatsapp_verify_token
    if not expected or mode != "subscribe" or not hmac.compare_digest(token.encode(), expected.encode()):
        raise HTTPException(status_code=403, detail="Verification failed.")
    return challenge


async def _signed_body(request: Request) -> bytes:
    if not settings.whatsapp_app_secret:
        raise HTTPException(status_code=503, detail="WhatsApp is not configured.")
    raw = await request.body()
    expected = "sha256=" + hmac.new(settings.whatsapp_app_secret.encode(), raw, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected.encode(), request.headers.get("X-Hub-Signature-256", "").encode()):
        raise HTTPException(status_code=403, detail="Invalid signature.")
    return raw


@router.post("/whatsapp/webhook")
def receive_messages(tasks: BackgroundTasks, raw: bytes = Depends(_signed_body), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    for entry in json.loads(raw).get("entry", []):
        for change in entry.get("changes", []):
            for message in change.get("value", {}).get("messages", []):
                if not _first_time(db, message["id"]):
                    continue  # Meta sends a message again when an answer is slow
                sender = message["from"]
                if message.get("type") == "text":
                    try:
                        phone: Optional[str] = normalize_phone(sender)
                    except ValueError:
                        phone = None
                    reply = answer(db, message["text"]["body"][:500], phone)["reply"]
                else:
                    reply = HELP
                db.add(
                    NotificationQueue(
                        channel="WHATSAPP", recipient=sender, subject="Reply", body=reply, status="QUEUED", next_retry_at=now
                    )
                )
    db.commit()
    tasks.add_task(send_queued)
    return {"status": "received"}


def _first_time(db: Session, message_id: str) -> bool:
    insert = (postgresql if db.get_bind().dialect.name == "postgresql" else sqlite).insert
    added = insert(InboundMessage).values(message_id=message_id).on_conflict_do_nothing().returning(InboundMessage.message_id)
    return db.execute(added).scalar() is not None
