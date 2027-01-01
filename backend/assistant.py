"""Answers landowners' questions from the database, on the website and on WhatsApp.

It gives only what the public land status page shows: no names, phone numbers or bank details.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import re
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.orm import Session

from backend.alerts import send_queued
from backend.config import settings
from backend.db.models import CitizenGrievance, InboundMessage, NotificationQueue, Parcel, Project
from backend.db.session import get_db
from backend.grievance_api import normalize_phone
from backend.lifecycle import IST, as_utc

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


def _money(value: float) -> str:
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
        lines.append(f"मुआवजा (Compensation): {_money(p.sanctioned_amount_inr)}, भुगतान (Paid): {_money(p.disbursed_amount_inr)}")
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


class Question(BaseModel):
    text: str = Field(min_length=1, max_length=500)


@router.post("/assistant/ask")
def ask(payload: Question, db: Session = Depends(get_db)):
    return answer(db, payload.text)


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
