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

from sqlalchemy.orm import Session

from backend.db.models import AuditLogEntry

# RFC 6234 SHA-256 of "GENESIS:DHARTI_CONTROL_PLANE_V2"
GENESIS_HASH = "b99877a1f3c95f97e291d1d4f6a4b5c49b0d92c46e4c17a9c8e2b2f8d7a610c1"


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
    last = db.query(AuditLogEntry).order_by(AuditLogEntry.sequence_no.desc()).first()
    seq = (last.sequence_no + 1) if last else 1
    prev_hash = last.entry_hash if last else GENESIS_HASH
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
    return entry


def verify_audit_chain(db: Session) -> Dict[str, Any]:
    entries = db.query(AuditLogEntry).order_by(AuditLogEntry.sequence_no.asc()).all()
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

    return {
        "valid": True,
        "checked_count": len(entries),
        "latest_hash": expected_prev,
        "genesis_hash": GENESIS_HASH,
    }
