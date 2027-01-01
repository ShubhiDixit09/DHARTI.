"""Persistent append-only RFC 6234 SHA-256 hash-chained audit ledger.

Note: This provides tamper-evident application-level integrity hashing persisted in
the database. For evidentiary admissibility in Indian courts, pair with eSign/DSC
and a Section 63 Bharatiya Sakshya Adhiniyam (BSA) certificate in production.
"""

from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.db.models import AuditHead, AuditLogEntry

GENESIS_HASH = hashlib.sha256(b"GENESIS:DHARTI_CONTROL_PLANE_V2").hexdigest()


def _compute_entry_hash(
    sequence_no: int,
    actor_email: str,
    actor_role: str,
    action: str,
    entity_type: str,
    entity_id: str,
    details_json: str,
    previous_hash: str,
    recorded_at_iso: str,
) -> str:
    payload = "|".join(
        [
            str(sequence_no),
            actor_email,
            actor_role,
            action,
            entity_type,
            entity_id,
            details_json,
            previous_hash,
            recorded_at_iso,
        ]
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def ensure_audit_head(db: Session) -> None:
    """Creates the chain-tip row if it is missing, adopting any entries already logged."""
    if db.get(AuditHead, 1) is not None:
        return
    last = db.query(AuditLogEntry).order_by(AuditLogEntry.sequence_no.desc()).first()
    db.add(
        AuditHead(
            id=1,
            last_sequence_no=last.sequence_no if last else 0,
            last_entry_hash=last.entry_hash if last else GENESIS_HASH,
        )
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # another worker created it first


def _lock_head(db: Session) -> tuple[int, str]:
    # A no-op UPDATE takes the write lock on PostgreSQL (row) and SQLite (database).
    # It is held until commit, so the read below always sees the real chain tip.
    locked = db.execute(
        update(AuditHead)
        .where(AuditHead.id == 1)
        .values(last_sequence_no=AuditHead.last_sequence_no)
        .execution_options(synchronize_session=False)
    )
    if locked.rowcount != 1:
        raise RuntimeError("Audit chain head is missing; run init_db() before writing audit events.")
    row = db.execute(select(AuditHead.last_sequence_no, AuditHead.last_entry_hash).where(AuditHead.id == 1)).one()
    return row.last_sequence_no, row.last_entry_hash


def append_audit_event(
    db: Session,
    *,
    actor_email: str,
    actor_role: str,
    action: str,
    entity_type: str,
    entity_id: str,
    actor_user_id: Optional[int] = None,
    ip_address: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
) -> AuditLogEntry:
    last_seq, prev_hash = _lock_head(db)
    seq = last_seq + 1
    recorded_at = datetime.now(timezone.utc).replace(microsecond=0)
    details_json = json.dumps(details or {}, sort_keys=True, ensure_ascii=False)
    entry_hash = _compute_entry_hash(
        seq,
        actor_email,
        actor_role,
        action,
        entity_type,
        str(entity_id),
        details_json,
        prev_hash,
        recorded_at.isoformat(),
    )
    entry = AuditLogEntry(
        sequence_no=seq,
        actor_user_id=actor_user_id,
        actor_email=actor_email,
        actor_role=actor_role,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        ip_address=ip_address,
        details_json=details_json,
        previous_hash=prev_hash,
        entry_hash=entry_hash,
        recorded_at=recorded_at,
    )
    db.add(entry)
    db.flush()
    db.execute(
        update(AuditHead)
        .where(AuditHead.id == 1)
        .values(last_sequence_no=seq, last_entry_hash=entry_hash)
        .execution_options(synchronize_session=False)
    )
    return entry


def verify_audit_chain(db: Session) -> Dict[str, Any]:
    # Read the tip first: entries committed while the log is being read are then ignored.
    head = db.execute(select(AuditHead.last_sequence_no, AuditHead.last_entry_hash).where(AuditHead.id == 1)).one_or_none()
    if head is None:
        return {"valid": False, "checked_count": 0, "reason": "Audit chain head record is missing."}
    entries = (
        db.query(AuditLogEntry)
        .filter(AuditLogEntry.sequence_no <= head.last_sequence_no)
        .order_by(AuditLogEntry.sequence_no.asc())
        .all()
    )
    expected_prev = GENESIS_HASH
    for idx, ev in enumerate(entries, start=1):
        if ev.sequence_no != idx:
            return {
                "valid": False,
                "checked_count": idx - 1,
                "broken_at_sequence": ev.sequence_no,
                "reason": "Sequence discontinuity detected.",
            }
        if ev.previous_hash != expected_prev:
            return {
                "valid": False,
                "checked_count": idx - 1,
                "broken_at_sequence": ev.sequence_no,
                "reason": "Previous-hash chain link mismatch.",
            }
        ts = ev.recorded_at
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        ts = ts.replace(microsecond=0)
        recomputed = _compute_entry_hash(
            ev.sequence_no,
            ev.actor_email,
            ev.actor_role,
            ev.action,
            ev.entity_type,
            ev.entity_id,
            ev.details_json,
            ev.previous_hash,
            ts.isoformat(),
        )
        if recomputed != ev.entry_hash or len(ev.entry_hash) != 64:
            return {
                "valid": False,
                "checked_count": idx - 1,
                "broken_at_sequence": ev.sequence_no,
                "reason": "SHA-256 content hash mismatch (record tampering detected).",
            }
        expected_prev = ev.entry_hash

    if len(entries) != head.last_sequence_no or expected_prev != head.last_entry_hash:
        return {
            "valid": False,
            "checked_count": len(entries),
            "broken_at_sequence": len(entries) + 1,
            "reason": "Newest audit entries are missing or do not match the recorded chain head.",
        }

    return {
        "valid": True,
        "checked_count": len(entries),
        "latest_hash": expected_prev,
        "genesis_hash": GENESIS_HASH,
    }
