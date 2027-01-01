"""Automated statutory alerts & retryable notification dispatch queue.

Generates deduplicated alerts for overdue/upcoming proposal deadlines, unpaid
sanctioned awards, active court stays, SIA unmapped vulnerable families, and
offline field survey conflicts. Supports IN_APP (live), EMAIL (SMTP), and
DLT-compliant SMS webhook delivery with honest DRY_RUN status when unconfigured.
"""

from __future__ import annotations

import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Dict, List

import httpx
from sqlalchemy.orm import Session

from backend.config import settings
from backend.db.models import (
    Alert,
    FieldSurvey,
    Household,
    NotificationQueue,
    ObjectionGrievance,
    Parcel,
    Project,
    Proposal,
)


def _ensure_alert(
    db: Session,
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
    existing = db.query(Alert).filter(Alert.dedup_key == dedup_key).first()
    if existing:
        return False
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

    # Queue in-app notification immediately
    db.add(
        NotificationQueue(
            alert_id=alert.id,
            channel="IN_APP",
            recipient=f"{district or state or 'NATIONAL'}_OPS",
            subject=alert.title,
            body=alert.message,
            status="SENT",
            attempts=1,
            sent_at=datetime.now(timezone.utc),
        )
    )
    return True


def scan_statutory_alerts(db: Session) -> Dict[str, int]:
    """Scans live DB tables for statutory deadlines, holds, and safeguard gaps."""
    now = datetime.now(timezone.utc)
    created = 0
    # Alerts are filtered by district, so each one needs its project's location.
    places = {
        pid: {"state": st, "district": dist}
        for pid, st, dist in db.query(Project.project_id, Project.state, Project.district)
    }

    # 1. Proposal statutory deadlines
    proposals: List[Proposal] = db.query(Proposal).filter(Proposal.status.in_(["IN_PROGRESS", "SENT_BACK"])).all()
    for p in proposals:
        if not p.stage_deadline_at:
            continue
        dl = p.stage_deadline_at
        if dl.tzinfo is None:
            dl = dl.replace(tzinfo=timezone.utc)
        days_left = (dl - now).days
        if days_left < 0:
            if _ensure_alert(
                db,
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
    for parcel in db.query(Parcel).all():
        if parcel.has_court_stay:
            where = f" ({parcel.chainage_start_km}-{parcel.chainage_end_km} km)" if parcel.chainage_start_km is not None else ""
            if _ensure_alert(
                db,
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

    db.commit()
    total_open = db.query(Alert).filter(Alert.status == "OPEN").count()
    return {"alerts_created": created, "total_open_alerts": total_open}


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


def dispatch_pending_notifications(db: Session, limit: int = 50) -> Dict[str, int]:
    """Processes queued notifications with honest provider status and retry backoff."""
    now = datetime.now(timezone.utc)
    queued = (
        db.query(NotificationQueue)
        .filter(NotificationQueue.status == "QUEUED")
        .order_by(NotificationQueue.id.asc())
        .limit(limit)
        .all()
    )
    sent = dry_run = failed = 0
    for item in queued:
        item.attempts += 1
        try:
            if item.channel == "IN_APP":
                item.status = "SENT"
                item.sent_at = now
                sent += 1
            elif item.channel == "EMAIL":
                if not settings.smtp_host:
                    item.status = "DRY_RUN"
                    item.last_error = "SMTP_HOST not configured; recorded safely in DB queue."
                    dry_run += 1
                else:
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
                    item.status = "SENT"
                    item.sent_at = now
                    sent += 1
            elif item.channel == "SMS_DLT":
                if not (settings.sms_provider_url and settings.sms_dlt_entity_id and settings.sms_api_key):
                    item.status = "DRY_RUN"
                    item.last_error = "DLT SMS provider credentials not configured; recorded safely in DB queue."
                    dry_run += 1
                else:
                    resp = httpx.post(
                        settings.sms_provider_url,
                        json={
                            "entity_id": settings.sms_dlt_entity_id,
                            "to": item.recipient,
                            "message": item.body[:160],
                        },
                        headers={"Authorization": f"Bearer {settings.sms_api_key}"},
                        timeout=10.0,
                    )
                    if 200 <= resp.status_code < 300:
                        item.status = "SENT"
                        item.sent_at = now
                        sent += 1
                    else:
                        item.status = "FAILED" if item.attempts >= 3 else "QUEUED"
                        item.last_error = f"SMS gateway HTTP {resp.status_code}"
                        item.next_retry_at = now + timedelta(minutes=5 * item.attempts)
                        failed += 1
        except Exception as exc:
            item.status = "FAILED" if item.attempts >= 3 else "QUEUED"
            item.last_error = str(exc)[:500]
            item.next_retry_at = now + timedelta(minutes=5 * item.attempts)
            failed += 1

    db.commit()
    return {"processed": len(queued), "sent": sent, "dry_run": dry_run, "failed": failed}
