"""Content-addressed, versioned Document Vault (local filesystem or India-region S3).

Replaces anonymous Google Apps Script webhook storage with strict MIME/size checks,
path traversal immunity, RFC 6234 SHA-256 verification on store & read, and immutable
version history recorded in PostgreSQL / SQLite.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Optional, Tuple

from sqlalchemy.orm import Session

from backend.audit import append_audit_event
from backend.config import settings
from backend.db.models import Document, DocumentVersion, User

# Stored type comes from the extension, and the content must match it. The type sent by
# the browser is ignored because the uploader controls it.
MIME_BY_EXTENSION = {
    ".pdf": "application/pdf",
    ".json": "application/json",
    ".geojson": "application/geo+json",
    ".kml": "application/vnd.google-earth.kml+xml",
    ".csv": "text/csv",
    ".txt": "text/plain",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}


logger = logging.getLogger("dharti.vault")


class VaultUnavailableError(RuntimeError):
    """Raised when uploads could not be stored durably."""


def content_matches_extension(content: bytes, ext: str) -> bool:
    if ext == ".pdf":
        return b"%PDF-" in content[:1024]
    if ext in (".jpg", ".jpeg"):
        return content.startswith(b"\xff\xd8\xff")
    if ext == ".png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if ext == ".webp":
        return content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if ext == ".xlsx":
        return content.startswith(b"PK\x03\x04")
    if b"\x00" in content:
        return False
    if ext in (".json", ".geojson"):
        try:
            json.loads(content.decode("utf-8-sig"))
        except ValueError:
            return False
    return True


def sanitize_filename(name: str) -> str:
    base = Path(str(name or "document.bin")).name
    base = re.sub(r"[^a-zA-Z0-9._-]", "_", base)
    return base[:180] or "document.bin"


def _local_object_path(sha256_hex: str) -> Path:
    if not re.fullmatch(r"[0-9a-f]{64}", sha256_hex):
        raise ValueError("Invalid SHA-256 object key.")
    base_dir = settings.vault_local_dir.resolve()
    target = (base_dir / sha256_hex[:2] / sha256_hex).resolve()
    if base_dir not in target.parents:
        raise ValueError("Path traversal blocked.")
    return target


def _s3_client():
    import boto3

    return boto3.client(
        "s3",
        region_name=settings.s3_region,
        endpoint_url=settings.s3_endpoint_url or None,
        aws_access_key_id=settings.s3_access_key_id or None,
        aws_secret_access_key=settings.s3_secret_access_key or None,
    )


@contextmanager
def _s3_errors():
    from botocore.exceptions import BotoCoreError, ClientError

    try:
        yield
    except (BotoCoreError, ClientError) as exc:
        logger.error("Document storage request failed: %s", exc)
        raise VaultUnavailableError("Document storage did not respond correctly. Please try again later.") from exc


def _store_bytes(content: bytes, sha256_hex: str) -> Tuple[str, str]:
    if settings.vault_problem:
        raise VaultUnavailableError(f"Document storage is not ready: {settings.vault_problem}")
    if settings.vault_backend == "s3":
        client = _s3_client()
        key = f"dharti-vault/{sha256_hex[:2]}/{sha256_hex}"
        with _s3_errors():
            client.put_object(
                Bucket=settings.s3_bucket,
                Key=key,
                Body=content,
                Metadata={"sha256": sha256_hex, "region": settings.s3_region},
            )
        return "s3", key

    # Default: content-addressed immutable local vault (deduplicates identical hashes)
    target = _local_object_path(sha256_hex)
    target.parent.mkdir(parents=True, exist_ok=True)
    if not target.exists():
        tmp = target.with_suffix(".tmp")
        with open(tmp, "wb") as f:
            f.write(content)
        os.replace(tmp, target)
    return "local", f"{sha256_hex[:2]}/{sha256_hex}"


def _read_bytes(storage_backend: str, object_key: str, expected_sha256: str) -> bytes:
    if storage_backend == "s3":
        with _s3_errors():
            obj = _s3_client().get_object(Bucket=settings.s3_bucket, Key=object_key)
            data = obj["Body"].read()
    else:
        target = _local_object_path(expected_sha256)
        if not target.exists():
            raise FileNotFoundError("Stored vault object missing on disk.")
        data = target.read_bytes()

    actual_sha = hashlib.sha256(data).hexdigest()
    if actual_sha != expected_sha256:
        raise RuntimeError(f"Vault integrity failure: expected {expected_sha256}, got {actual_sha}.")
    return data


def store_document_version(
    db: Session,
    *,
    filename: str,
    content: bytes,
    title: str,
    doc_type: str,
    actor: User,
    project_id: Optional[str] = None,
    parcel_id: Optional[int] = None,
    state: Optional[str] = None,
    district: Optional[str] = None,
    existing_doc_uid: Optional[str] = None,
    change_note: str = "Initial upload",
    ip_address: Optional[str] = None,
) -> tuple[Document, DocumentVersion]:
    if not content:
        raise ValueError("Uploaded file is empty.")
    if len(content) > settings.vault_max_upload_bytes:
        raise ValueError(f"File exceeds {settings.vault_max_upload_bytes // (1024 * 1024)} MiB upload limit.")

    safe_name = sanitize_filename(filename)
    ext = Path(safe_name).suffix.lower()
    if ext not in MIME_BY_EXTENSION:
        raise ValueError(f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(MIME_BY_EXTENSION))}")
    if not content_matches_extension(content, ext):
        raise ValueError(f"File content does not match its '{ext}' extension.")
    clean_mime = MIME_BY_EXTENSION[ext]

    sha256_hex = hashlib.sha256(content).hexdigest()
    storage_backend, object_key = _store_bytes(content, sha256_hex)

    if existing_doc_uid:
        # Row lock: two simultaneous uploads must not claim the same version number.
        doc = (
            db.query(Document)
            .filter(Document.doc_uid == existing_doc_uid)
            .populate_existing()
            .with_for_update()
            .first()
        )
        if not doc:
            raise FileNotFoundError(f"Document '{existing_doc_uid}' not found.")
        next_version = doc.current_version + 1
        doc.current_version = next_version
    else:
        doc_uid = f"DOC-{uuid.uuid4().hex[:10].upper()}"
        doc = Document(
            doc_uid=doc_uid,
            title=title.strip() or safe_name,
            doc_type=doc_type.strip().upper() or "OTHER",
            project_id=project_id,
            parcel_id=parcel_id,
            current_version=1,
            state=state,
            district=district,
            created_by_user_id=actor.id,
        )
        db.add(doc)
        db.flush()
        next_version = 1

    ver = DocumentVersion(
        document_id=doc.id,
        version_number=next_version,
        filename=safe_name,
        mime_type=clean_mime,
        file_size_bytes=len(content),
        sha256=sha256_hex,
        storage_backend=storage_backend,
        object_key=object_key,
        uploaded_by_user_id=actor.id,
        uploaded_by_name=actor.full_name,
        change_note=change_note.strip() or f"Version {next_version}",
    )
    db.add(ver)

    append_audit_event(
        db,
        actor_user_id=actor.id,
        actor_email=actor.email,
        actor_role=actor.role,
        action="DOCUMENT_VERSION_UPLOADED",
        entity_type="DOCUMENT",
        entity_id=doc.doc_uid,
        ip_address=ip_address,
        details={
            "version": next_version,
            "filename": safe_name,
            "sha256": sha256_hex,
            "size_bytes": len(content),
            "storage_backend": storage_backend,
        },
    )
    db.commit()
    db.refresh(doc)
    db.refresh(ver)
    return doc, ver


def retrieve_document_bytes(doc_ver: DocumentVersion) -> bytes:
    return _read_bytes(doc_ver.storage_backend, doc_ver.object_key, doc_ver.sha256)
