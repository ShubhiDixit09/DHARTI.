"""Automated statutory alerts & retryable notification dispatch queue.

Generates deduplicated alerts for overdue/upcoming proposal deadlines, unpaid
sanctioned awards, active court stays, SIA unmapped vulnerable families, and
offline field survey conflicts. Supports IN_APP (live), EMAIL (HTTP API or SMTP), and
DLT-compliant SMS webhook delivery with honest DRY_RUN status when unconfigured.
"""

from __future__ import annotations

import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Dict, List, Set

import httpx
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from backend.config import settings
from backend.db.models import (
    Alert,
    CitizenGrievance,
    FieldSurvey,
    Household,
    NotificationQueue,
    ObjectionGrievance,
    Parcel,
    Project,
    Proposal,
    User,
)
from backend.db.session import SessionLocal, engine
from backend.forecast import forecast, stage_durations
from backend.lifecycle import IST, as_utc, refresh_deadline


SCAN_LOCK_ID = 26017

# Who acts on each kind of alert. Critical ones are also emailed to these officers.
ALERT_OFFICERS = {
    "SIA_GAP": ("REHAB_OFFICER", "DISTRICT_COLLECTOR"),
}
DEFAULT_ALERT_OFFICERS = ("CALA", "DISTRICT_COLLECTOR")


def _notify(db: Session, alert: Alert) -> None:
    now = datetime.now(timezone.utc)
    db.add(
        NotificationQueue(
            alert_id=alert.id,
            channel="IN_APP",
            recipient=f"{alert.district or alert.state or 'NATIONAL'}_OPS",
            subject=alert.title,
            body=alert.message,
            status="SENT",
            attempts=1,
            sent_at=now,
        )
    )
    if alert.severity != "CRITICAL" or not alert.district:
        return
    officers = db.query(User).filter(
        User.is_active.is_(True),
        User.role.in_(ALERT_OFFICERS.get(alert.alert_type, DEFAULT_ALERT_OFFICERS)),
        User.jurisdiction_level == "DISTRICT",
        User.jurisdiction_state == alert.state,
        User.jurisdiction_district == alert.district,
    )
    for officer in officers:
        db.add(
            NotificationQueue(
                alert_id=alert.id,
                channel="EMAIL",
                recipient=officer.email,
                subject=alert.title,
                # Names and case details stay inside the system.
                body=f"{alert.title}\n\nSign in to DHARTI to see the details and act on it.",
                status="QUEUED",
                next_retry_at=now,
            )
        )


def _ensure_alert(
    db: Session,
    seen: Set[str],
    *,
    dedup_key: str,
    alert_type: str,
    severity: str,
    title: str,
    message: str,
    entity_type: str,
    entity_id: str,
    project_id: str | None = None,
    state: str | None = None,
    district: str | None = None,
) -> bool:
    seen.add(dedup_key)
    existing = db.query(Alert).filter(Alert.dedup_key == dedup_key).first()
    if existing and existing.status != "RESOLVED":
        return False
    if existing:  # the problem came back
        existing.status = "OPEN"
        existing.message = message
        existing.created_at = datetime.now(timezone.utc)
        _notify(db, existing)
        return True
    alert = Alert(
        dedup_key=dedup_key,
        alert_type=alert_type,
        severity=severity,
        title=title[:255],
        message=message,
        project_id=project_id,
        state=state,
        district=district,
        entity_type=entity_type,
        entity_id=entity_id,
        status="OPEN",
    )
    db.add(alert)
    db.flush()

    _notify(db, alert)
    return True


def scan_statutory_alerts(db: Session) -> Dict[str, int]:
    """Scans live DB tables for statutory deadlines, holds, and safeguard gaps."""
    if db.get_bind().dialect.name == "postgresql":
        # One scan at a time, released on commit. Two together would insert the same alert twice.
        db.execute(select(func.pg_advisory_xact_lock(SCAN_LOCK_ID)))
    now = datetime.now(timezone.utc)
    created = 0
    seen: Set[str] = set()
    # Alerts are filtered by district, so each one needs its project's location.
    places = {
        pid: {"state": st, "district": dist}
        for pid, st, dist in db.query(Project.project_id, Project.state, Project.district)
    }

    # 1. Proposal statutory deadlines
    proposals: List[Proposal] = db.query(Proposal).filter(Proposal.status.in_(["IN_PROGRESS", "SENT_BACK"])).all()
    for p in proposals:
        if p.project_id:
            refresh_deadline(db, p)  # an open court stay moves the legal date every day
        if not p.stage_deadline_at:
            continue
        dl = p.stage_deadline_at
        if dl.tzinfo is None:
            dl = dl.replace(tzinfo=timezone.utc)
        days_left = (dl - now).days
        if days_left < 0:
            if _ensure_alert(
                db,
                seen,
                dedup_key=f"PROP_BREACH:{p.docket_id}:{p.current_stage}",
                alert_type="DEADLINE_BREACH",
                severity="CRITICAL",
                title=f"Statutory deadline breached: {p.docket_id}",
                message=f"{p.project_name} exceeded deadline at stage {p.current_stage} by {abs(days_left)} day(s).",
                entity_type="PROPOSAL",
                entity_id=p.docket_id,
                project_id=p.project_id,
                state=p.state,
                district=p.district,
            ):
                created += 1
        elif days_left <= 7:
            if _ensure_alert(
                db,
                seen,
                dedup_key=f"PROP_SOON:{p.docket_id}:{p.current_stage}",
                alert_type="DEADLINE_UPCOMING",
                severity="WARNING",
                title=f"Deadline in {days_left}d: {p.docket_id}",
                message=f"{p.project_name} stage {p.current_stage} statutory deadline falls on {dl.date().isoformat()}.",
                entity_type="PROPOSAL",
                entity_id=p.docket_id,
                project_id=p.project_id,
                state=p.state,
                district=p.district,
            ):
                created += 1

    # 2. Objection SLA deadlines
    for ob in db.query(ObjectionGrievance).filter(ObjectionGrievance.status.in_(["OPEN", "HEARING"])).all():
        dl = ob.sla_due_at
        if dl.tzinfo is None:
            dl = dl.replace(tzinfo=timezone.utc)
        if dl < now:
            if _ensure_alert(
                db,
                seen,
                dedup_key=f"OBJ_BREACH:{ob.docket_ref}",
                alert_type="DEADLINE_BREACH",
                severity="CRITICAL",
                title=f"Grievance SLA breached: {ob.docket_ref}",
                message=f"{ob.statutory_section} objection by {ob.complainant_name} is overdue.",
                entity_type="OBJECTION",
                entity_id=ob.docket_ref,
                project_id=ob.project_id,
                **places.get(ob.project_id, {}),
            ):
                created += 1

    # 3. Court stays & unpaid compensation
    unpaid = Parcel.sanctioned_amount_inr > Parcel.disbursed_amount_inr
    for parcel in db.query(Parcel).filter(or_(Parcel.has_court_stay.is_(True), unpaid)):
        if parcel.has_court_stay:
            where = f" ({parcel.chainage_start_km}-{parcel.chainage_end_km} km)" if parcel.chainage_start_km is not None else ""
            if _ensure_alert(
                db,
                seen,
                dedup_key=f"COURT_STAY:{parcel.parcel_code}",
                alert_type="COURT_STAY",
                severity="CRITICAL",
                title=f"Active court stay on {parcel.parcel_code}",
                message=f"Survey {parcel.survey_number}{where} blocked by stay order {parcel.stay_case_ref or 'pending'}.",
                entity_type="PARCEL",
                entity_id=parcel.parcel_code,
                project_id=parcel.project_id,
                state=parcel.state,
                district=parcel.district,
            ):
                created += 1
        if parcel.sanctioned_amount_inr > parcel.disbursed_amount_inr and parcel.sanctioned_amount_inr > 0:
            due = parcel.sanctioned_amount_inr - parcel.disbursed_amount_inr
            if _ensure_alert(
                db,
                seen,
                dedup_key=f"UNPAID:{parcel.parcel_code}",
                alert_type="UNPAID_AWARD",
                severity="WARNING",
                title=f"Unpaid compensation: {parcel.parcel_code}",
                message=f"Pending compensation INR {due:,.2f} on survey {parcel.survey_number}.",
                entity_type="PARCEL",
                entity_id=parcel.parcel_code,
                project_id=parcel.project_id,
                state=parcel.state,
                district=parcel.district,
            ):
                created += 1

    # 4. Unmapped vulnerable SIA households
    unmapped = (
        db.query(Household)
        .filter(
            Household.is_vulnerable.is_(True),
            Household.has_award_mapping.is_(False),
            Household.has_rnr_mapping.is_(False),
            Household.is_reviewed_ineligible.is_(False),
        )
        .all()
    )
    for hh in unmapped:
        if _ensure_alert(
            db,
            seen,
            dedup_key=f"SIA_GAP:{hh.household_code}",
            alert_type="SIA_GAP",
            severity="CRITICAL",
            title=f"Unmapped vulnerable household: {hh.household_code}",
            message=f"RFCTLARR Sec 16 safeguard: {hh.head_name} ({hh.category}) lacks award or R&R mapping.",
            entity_type="HOUSEHOLD",
            entity_id=hh.household_code,
            project_id=hh.project_id,
            **places.get(hh.project_id, {}),
        ):
            created += 1

    # 5. Offline field survey sync conflicts
    for sv in db.query(FieldSurvey).filter(FieldSurvey.sync_status == "CONFLICT").all():
        if _ensure_alert(
            db,
            seen,
            dedup_key=f"SURVEY_CONFLICT:{sv.client_uuid}",
            alert_type="SURVEY_CONFLICT",
            severity="WARNING",
            title=f"Field survey sync conflict: {sv.client_uuid[:8]}",
            message=sv.conflict_reason or "Server record changed after offline survey capture.",
            entity_type="FIELD_SURVEY",
            entity_id=sv.client_uuid,
            project_id=sv.project_id,
            **places.get(sv.project_id, {}),
        ):
            created += 1

    # 6. Landowner grievances without a reply
    overdue = db.query(CitizenGrievance).filter(
        CitizenGrievance.status == "OPEN", CitizenGrievance.due_at < now
    )
    for g in overdue:
        if _ensure_alert(
            db,
            seen,
            dedup_key=f"GRIEVANCE:{g.grievance_ref}",
            alert_type="GRIEVANCE_OVERDUE",
            severity="CRITICAL",
            title=f"Grievance without a reply: {g.grievance_ref}",
            message=f"Filed on {as_utc(g.filed_at).astimezone(IST).date()} about '{g.category}'. No reply yet.",
            entity_type="GRIEVANCE",
            entity_id=g.grievance_ref,
            project_id=g.project_id,
            **places.get(g.project_id, {}),
        ):
            created += 1

    # 7. Cases likely to miss a legal limit that has not passed yet
    durations = stage_durations(db)
    for p in proposals:
        view = forecast(db, p, durations)
        if view["risk"] != "HIGH" or not view["legal_limit"] or not view["stage_done_by"]:
            continue
        if view["legal_limit"] < str(now.astimezone(IST).date()):
            continue  # already reported as a breach
        if _ensure_alert(
            db,
            seen,
            dedup_key=f"DELAY_RISK:{p.docket_id}:{p.current_stage}",
            alert_type="DELAY_RISK",
            severity="WARNING",
            title=f"Likely to miss the legal limit: {p.docket_id}",
            message=f"{p.project_name}: {' '.join(view['reasons'])} Legal limit {view['legal_limit']}.",
            entity_type="PROPOSAL",
            entity_id=p.docket_id,
            project_id=p.project_id,
            state=p.state,
            district=p.district,
        ):
            created += 1

    resolved = 0
    for alert in db.query(Alert).filter(Alert.status != "RESOLVED"):
        if alert.dedup_key not in seen:
            alert.status = "RESOLVED"
            resolved += 1

    db.commit()
    total_open = db.query(Alert).filter(Alert.status == "OPEN").count()
    return {"alerts_created": created, "alerts_resolved": resolved, "total_open_alerts": total_open}


def enqueue_notification(db: Session, *, channel: str, recipient: str, subject: str, body: str) -> NotificationQueue:
    ch = channel.upper()
    if ch not in ("IN_APP", "EMAIL", "SMS_DLT"):
        raise ValueError("channel must be IN_APP, EMAIL, or SMS_DLT.")
    item = NotificationQueue(
        channel=ch,
        recipient=recipient.strip()[:255],
        subject=subject.strip()[:255],
        body=body.strip(),
        status="QUEUED",
        attempts=0,
        next_retry_at=datetime.now(timezone.utc),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


class _NotConfigured(Exception):
    """The channel has no provider, so the message stays recorded but is not sent."""


def _send_email(item: NotificationQueue) -> None:
    if settings.email_api_key:
        httpx.post(
            settings.email_api_url,
            json={"from": settings.smtp_from, "to": [item.recipient], "subject": item.subject, "text": item.body},
            headers={"Authorization": f"Bearer {settings.email_api_key}"},
            timeout=10.0,
        ).raise_for_status()
        return
    if not settings.smtp_host:
        raise _NotConfigured("Neither EMAIL_API_KEY nor SMTP_HOST is configured.")
    msg = EmailMessage()
    msg["From"] = settings.smtp_from
    msg["To"] = item.recipient
    msg["Subject"] = item.subject
    msg.set_content(item.body)
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
        smtp.starttls()
        if settings.smtp_user:
            smtp.login(settings.smtp_user, settings.smtp_password)
        smtp.send_message(msg)


def _send_sms(item: NotificationQueue) -> None:
    if not (settings.sms_provider_url and settings.sms_dlt_entity_id and settings.sms_api_key):
        raise _NotConfigured("DLT SMS provider credentials are not configured.")
    httpx.post(
        settings.sms_provider_url,
        json={"entity_id": settings.sms_dlt_entity_id, "to": item.recipient, "message": item.body[:160]},
        headers={"Authorization": f"Bearer {settings.sms_api_key}"},
        timeout=10.0,
    ).raise_for_status()


def _send_whatsapp(item: NotificationQueue) -> None:
    if not (settings.whatsapp_api_url and settings.whatsapp_token):
        raise _NotConfigured("WHATSAPP_API_URL and WHATSAPP_TOKEN are not configured.")
    httpx.post(
        settings.whatsapp_api_url,
        json={"messaging_product": "whatsapp", "to": item.recipient, "type": "text", "text": {"body": item.body[:4096]}},
        headers={"Authorization": f"Bearer {settings.whatsapp_token}"},
        timeout=10.0,
    ).raise_for_status()


SENDERS = {"EMAIL": _send_email, "SMS_DLT": _send_sms, "WHATSAPP": _send_whatsapp, "IN_APP": lambda item: None}


def dispatch_pending_notifications(db: Session, limit: int = 50) -> Dict[str, int]:
    """Sends queued notifications that are due, with up to 3 attempts each."""
    now = datetime.now(timezone.utc)
    due = [NotificationQueue.status == "QUEUED", NotificationQueue.next_retry_at <= now]
    ids = [row.id for row in db.query(NotificationQueue.id).filter(*due).order_by(NotificationQueue.id).limit(limit)]
    counts = {"processed": 0, "sent": 0, "dry_run": 0, "failed": 0}
    for item_id in ids:
        # One transaction per message, and a lock so that two servers never send the same one.
        item = (
            db.query(NotificationQueue)
            .filter(NotificationQueue.id == item_id, *due)
            .populate_existing()
            .with_for_update(skip_locked=True)
            .first()
        )
        if not item:
            continue
        item.attempts += 1
        item.last_error = None
        try:
            SENDERS[item.channel](item)
        except _NotConfigured as exc:
            item.status = "DRY_RUN"
            item.last_error = str(exc)
            counts["dry_run"] += 1
        except Exception as exc:  # any provider failure is retried later
            item.status = "FAILED" if item.attempts >= 3 else "QUEUED"
            item.last_error = f"{type(exc).__name__}: {exc}"[:500]
            item.next_retry_at = now + timedelta(minutes=5 * item.attempts)
            counts["failed"] += 1
        else:
            item.status = "SENT"
            item.sent_at = datetime.now(timezone.utc)
            counts["sent"] += 1
        counts["processed"] += 1
        db.commit()
    return counts


def send_queued() -> None:
    with SessionLocal() as db:
        dispatch_pending_notifications(db)


def run_scheduled_alerts() -> None:
    """One background round. With several servers, only the one that gets the lock scans."""
    with SessionLocal() as db:
        # The lock lasts until the scan commits.
        if engine.dialect.name != "postgresql" or db.scalar(select(func.pg_try_advisory_xact_lock(SCAN_LOCK_ID))):
            scan_statutory_alerts(db)
        db.rollback()
        dispatch_pending_notifications(db)
