"""Security, authentication, jurisdiction-scoped RBAC, DPDP masking, and SSRF guards."""

from __future__ import annotations

import hashlib
import hmac
import ipaddress
import secrets
import socket
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Deque, Dict, Optional, Sequence
from urllib.parse import urlparse

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import and_, false, func, true
from sqlalchemy.orm import Session

from backend.config import settings
from backend.db.models import User, UserSession
from backend.db.session import get_db

# ---------------------------------------------------------------------------
# Salted scrypt password hashing (stdlib, zero external crypto deps)
# ---------------------------------------------------------------------------

_SCRYPT_N = 16384
_SCRYPT_R = 8
_SCRYPT_P = 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=_SCRYPT_N, r=_SCRYPT_R, p=_SCRYPT_P, dklen=32)
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${salt.hex()}${derived.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        parts = stored_hash.split("$")
        if len(parts) != 6 or parts[0] != "scrypt":
            return False
        n, r, p = int(parts[1]), int(parts[2]), int(parts[3])
        salt = bytes.fromhex(parts[4])
        expected = bytes.fromhex(parts[5])
        derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=n, r=r, p=p, dklen=len(expected))
        return hmac.compare_digest(derived, expected)
    except Exception:
        return False


def hash_session_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_session(db: Session, user: User, ip_address: Optional[str], user_agent: Optional[str]) -> str:
    raw_token = secrets.token_urlsafe(32)
    token_hash = hash_session_token(raw_token)
    expires_at = datetime.now(timezone.utc) + timedelta(hours=settings.session_ttl_hours)
    sess = UserSession(
        user_id=user.id,
        token_hash=token_hash,
        ip_address=(ip_address or "")[:64] or None,
        user_agent=(user_agent or "")[:255] or None,
        expires_at=expires_at,
    )
    db.add(sess)
    db.commit()
    return raw_token


def revoke_session(db: Session, raw_token: str) -> bool:
    token_hash = hash_session_token(raw_token)
    sess = db.query(UserSession).filter(UserSession.token_hash == token_hash, UserSession.revoked_at.is_(None)).first()
    if not sess:
        return False
    sess.revoked_at = datetime.now(timezone.utc)
    db.commit()
    return True


def _extract_bearer(request: Request) -> Optional[str]:
    auth = request.headers.get("Authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    cookie_tok = request.cookies.get("dharti_session")
    if cookie_tok:
        return cookie_tok.strip()
    return None


def get_optional_user(request: Request, db: Session = Depends(get_db)) -> Optional[User]:
    raw_token = _extract_bearer(request)
    if not raw_token:
        return None
    token_hash = hash_session_token(raw_token)
    now = datetime.now(timezone.utc)
    sess = (
        db.query(UserSession)
        .filter(UserSession.token_hash == token_hash, UserSession.revoked_at.is_(None))
        .first()
    )
    if not sess:
        return None
    expires = sess.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires <= now:
        return None
    user = db.query(User).filter(User.id == sess.user_id, User.is_active.is_(True)).first()
    return user


def get_current_user(user: Optional[User] = Depends(get_optional_user)) -> User:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide a valid Bearer session token.",
        )
    return user


def require_roles(allowed_roles: Sequence[str]):
    allowed = set(allowed_roles)

    def _checker(user: User = Depends(get_current_user)) -> User:
        if user.role == "ADMIN" or user.role in allowed:
            return user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{user.role}' is not authorized for this action.",
        )

    return _checker


def check_jurisdiction(user: User, state: Optional[str] = None, district: Optional[str] = None, project_id: Optional[str] = None) -> bool:
    """Enforces jurisdiction boundaries (e.g., District Collector sees only their district)."""
    if user.role in ("ADMIN", "MINISTRY_DOLR", "AUDITOR_CAG") or user.jurisdiction_level == "NATIONAL":
        return True
    if user.jurisdiction_level == "STATE":
        return bool(state and user.jurisdiction_state and state.strip().lower() == user.jurisdiction_state.strip().lower())
    if user.jurisdiction_level == "DISTRICT":
        state_ok = (not user.jurisdiction_state) or (
            state and state.strip().lower() == user.jurisdiction_state.strip().lower()
        )
        dist_ok = bool(district and user.jurisdiction_district and district.strip().lower() == user.jurisdiction_district.strip().lower())
        return state_ok and dist_ok
    if user.jurisdiction_level == "PROJECT":
        return bool(project_id and user.jurisdiction_project_id and project_id == user.jurisdiction_project_id)
    return False


def enforce_jurisdiction(user: User, state: Optional[str] = None, district: Optional[str] = None, project_id: Optional[str] = None) -> None:
    if not check_jurisdiction(user, state=state, district=district, project_id=project_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: record lies outside your assigned jurisdiction.",
        )


def jurisdiction_clause(user: User, *, state, district, project_id):
    """SQL version of check_jurisdiction, for filtering list queries."""
    if user.role in ("ADMIN", "MINISTRY_DOLR", "AUDITOR_CAG") or user.jurisdiction_level == "NATIONAL":
        return true()

    def same(column, value):
        return func.lower(func.trim(column)) == value.strip().lower()

    if user.jurisdiction_level == "STATE" and user.jurisdiction_state:
        return same(state, user.jurisdiction_state)
    if user.jurisdiction_level == "DISTRICT" and user.jurisdiction_district:
        district_ok = same(district, user.jurisdiction_district)
        return and_(same(state, user.jurisdiction_state), district_ok) if user.jurisdiction_state else district_ok
    if user.jurisdiction_level == "PROJECT" and user.jurisdiction_project_id:
        return project_id == user.jurisdiction_project_id
    return false()


# Officials whose duties need landowner and family details.
PERSONAL_DATA_ROLES = (
    "ADMIN", "MINISTRY_DOLR", "STATE_REVENUE", "DISTRICT_COLLECTOR", "CALA",
    "REHAB_OFFICER", "FIELD_SURVEYOR", "AUDITOR_CAG",
)


def client_ip(request: Request) -> Optional[str]:
    if settings.client_ip_header:
        forwarded = request.headers.get(settings.client_ip_header, "").strip()
        if forwarded:
            return forwarded[:64]
    return request.client.host if request.client else None


# ---------------------------------------------------------------------------
# DPDP Act 2023 / Rules 2025 Masking Helpers
# ---------------------------------------------------------------------------

def mask_identifier(value: Optional[str], visible_tail: int = 4) -> Optional[str]:
    if not value:
        return None
    s = value.strip()
    if len(s) <= visible_tail:
        return "X" * len(s)
    return "X" * (len(s) - visible_tail) + s[-visible_tail:]


def mask_phone(value: Optional[str]) -> Optional[str]:
    return mask_identifier(value, visible_tail=4)


# ---------------------------------------------------------------------------
# SSRF Protection Guard for Outbound Probes & Database Checks
# ---------------------------------------------------------------------------

def is_safe_public_ip(ip_str: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return False
    return not (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


def validate_outbound_url(url: str, allowed_suffixes: Optional[Sequence[str]] = None) -> tuple[bool, str]:
    try:
        parsed = urlparse(url)
    except Exception:
        return False, "Malformed URL."
    if parsed.scheme != "https":
        return False, "Only https:// URLs are permitted."
    host = (parsed.hostname or "").lower().strip(".")
    if not host:
        return False, "Missing hostname."
    if host in ("localhost", "localhost.localdomain", "metadata.google.internal") or host.endswith((".local", ".internal")):
        return False, "Local/internal hostnames are blocked."

    # Reject literal private/loopback/metadata IP addresses immediately
    try:
        ipaddress.ip_address(host)
        if not is_safe_public_ip(host):
            return False, "Private, loopback, link-local, or reserved IP addresses are blocked."
    except ValueError:
        pass

    suffixes = [s.strip().lower() for s in (allowed_suffixes or settings.connector_allowed_hosts) if s.strip()]
    if suffixes and not any(host == s.lstrip(".") or host.endswith(s) for s in suffixes):
        return False, f"Hostname '{host}' is not in the outbound allowlist."

    try:
        infos = socket.getaddrinfo(host, parsed.port or 443, type=socket.SOCK_STREAM)
    except socket.gaierror:
        return False, f"Hostname '{host}' could not be resolved."

    for info in infos:
        resolved_ip = info[4][0]
        if not is_safe_public_ip(resolved_ip):
            return False, "Resolved IP lies in a private, loopback, or restricted range."

    return True, "OK"


def validate_db_host(host: str, port: int = 5432, allow_private: bool = False) -> tuple[bool, str]:
    if not host:
        return False, "Database host is required."
    low = host.lower().strip(".")
    if not allow_private:
        if low in ("localhost", "localhost.localdomain", "metadata.google.internal") or low.endswith((".local", ".internal")):
            return False, "Loopback/internal database targets are blocked by SSRF policy."
        try:
            ipaddress.ip_address(low)
            if not is_safe_public_ip(low):
                return False, "Private/loopback database IPs are blocked by SSRF policy."
        except ValueError:
            pass
        if port not in (5432, 5433, 6432, 6543):
            return False, f"Port {port} is not an allowed PostgreSQL port."
        try:
            infos = socket.getaddrinfo(low, port, type=socket.SOCK_STREAM)
        except socket.gaierror:
            return False, f"Database host '{low}' could not be resolved."
        for info in infos:
            if not is_safe_public_ip(info[4][0]):
                return False, "Resolved database IP lies in a restricted network range."
    return True, "OK"


# ---------------------------------------------------------------------------
# In-memory Sliding-Window Rate Limiter
# ---------------------------------------------------------------------------

class SlidingWindowRateLimiter:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def allow(self, key: str, limit: int, window_seconds: float = 60.0) -> bool:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            if len(self._buckets) > 10000:  # forget visitors who left
                for old in [k for k, b in self._buckets.items() if not b or b[-1] < cutoff]:
                    del self._buckets[old]
            dq = self._buckets[key]
            while dq and dq[0] < cutoff:
                dq.popleft()
            if len(dq) >= limit:
                return False
            dq.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


rate_limiter = SlidingWindowRateLimiter()
