"""Honest external adapter registry and SSRF-safe connectivity probes.

Important transparency note: Bhoomi Rashi, PFMS, eCourts, state RoR portals, and
Bhu-Naksha do not expose open public APIs to third parties. Each adapter explicitly
reports its operational mode: SANDBOX, BULK_IMPORT, or LIVE. Probes never fake
HTTP 200 or ONLINE status when a host is unreachable or blocked.
"""

from __future__ import annotations

import hashlib
import ssl
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

import httpx
from sqlalchemy import text

from backend.config import settings
from backend.db.session import engine
from backend.security import validate_db_host, validate_outbound_url

ADAPTER_REGISTRY: List[Dict[str, str]] = [
    {
        "adapter_id": "MORTH_BHOOMIRASHI",
        "name": "MoRTH Bhoomi Rashi",
        "category": "CENTRAL_ACQUISITION",
        "official_domain": "https://bhoomirashi.gov.in",
        "mode": "BULK_IMPORT",
        "notes": "No public student API. Supports official CSV/gazette PDF import.",
    },
    {
        "adapter_id": "MOEFCC_PARIVESH",
        "name": "MoEFCC PARIVESH 2.0",
        "category": "CLEARANCES_ENVIRONMENT",
        "official_domain": "https://parivesh.nic.in",
        "mode": "SANDBOX",
        "notes": "No public write/query API. Manual upload of Stage-I/II PDFs supported.",
    },
    {
        "adapter_id": "ECOURTS_SERVICES",
        "name": "eCourts & NJDG",
        "category": "JUDICIAL_LITIGATION",
        "official_domain": "https://ecourts.gov.in",
        "mode": "SANDBOX",
        "notes": "No public bulk API. Court stays recorded via verified order upload.",
    },
    {
        "adapter_id": "PFMS_TREASURY",
        "name": "PFMS Treasury",
        "category": "FINANCIAL_TREASURY",
        "official_domain": "https://pfms.nic.in",
        "mode": "BULK_IMPORT",
        "notes": "Reconciliation runs via /api/imports/pfms-csv payment advice upload.",
    },
    {
        "adapter_id": "STATE_ROR_CSV",
        "name": "State RoR (Bhoomi / Bhulekh / AnyRoR / Jamabandi / Jharbhoomi)",
        "category": "REVENUE_RECORDS",
        "official_domain": "https://dolr.gov.in",
        "mode": "BULK_IMPORT",
        "notes": "Normalized CSV import via /api/imports/ror-csv with co-owner shares.",
    },
    {
        "adapter_id": "CADASTRAL_GIS",
        "name": "Cadastral GIS (GeoJSON / KML)",
        "category": "SPATIAL_GIS",
        "official_domain": "https://bhuvan.nrsc.gov.in",
        "mode": "BULK_IMPORT",
        "notes": "Validated Shapely import via /api/imports/geojson and /api/imports/kml.",
    },
    {
        "adapter_id": "EGAZETTE_INDIA",
        "name": "The Gazette of India (eGazette)",
        "category": "STATUTORY_NOTIFICATIONS",
        "official_domain": "https://egazette.gov.in",
        "mode": "SANDBOX",
        "notes": "Upload signed Gazette PDFs into the versioned document vault.",
    },
    {
        "adapter_id": "NIC_PARICHAY",
        "name": "NIC Parichay SSO",
        "category": "IDENTITY_AUTH",
        "official_domain": "https://parichay.nic.in",
        "mode": "SANDBOX",
        "notes": "Planned gov.in deployment SSO; current build uses salted scrypt + DB sessions.",
    },
]


def list_adapters() -> List[Dict[str, str]]:
    return ADAPTER_REGISTRY


def probe_external_url(service_name: str, target_url: str) -> Dict[str, Any]:
    """Performs an honest, TLS-verified, SSRF-guarded HTTPS GET probe."""
    ok, reason = validate_outbound_url(target_url)
    now = datetime.now(timezone.utc).isoformat()
    if not ok:
        return {
            "success": False,
            "service": service_name,
            "url": target_url,
            "health_status": "BLOCKED_BY_POLICY",
            "status_code": 0,
            "latency_ms": 0.0,
            "sha256": None,
            "retrieved_at": now,
            "message": f"Blocked by SSRF/TLS policy: {reason}",
        }

    t0 = time.perf_counter()
    try:
        with httpx.Client(verify=True, timeout=3.5, follow_redirects=False) as client:
            resp = client.get(target_url, headers={"User-Agent": "DHARTI-HealthProbe/2.0"})
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        digest = hashlib.sha256(resp.content[:4096]).hexdigest() if resp.content else None
        reachable = 200 <= resp.status_code < 400
        return {
            "success": reachable,
            "service": service_name,
            "url": target_url,
            "health_status": "ONLINE" if reachable else f"HTTP_{resp.status_code}",
            "status_code": resp.status_code,
            "latency_ms": latency_ms,
            "sha256": digest,
            "tls_verified": True,
            "retrieved_at": now,
            "message": f"Measured HTTP {resp.status_code} in {latency_ms:.2f}ms (TLS verified).",
        }
    except httpx.TimeoutException:
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "success": False,
            "service": service_name,
            "url": target_url,
            "health_status": "TIMEOUT",
            "status_code": 0,
            "latency_ms": latency_ms,
            "sha256": None,
            "tls_verified": False,
            "retrieved_at": now,
            "message": f"Connection timed out after {latency_ms:.2f}ms.",
        }
    except (ssl.SSLError, httpx.ConnectError, httpx.HTTPError) as exc:
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "success": False,
            "service": service_name,
            "url": target_url,
            "health_status": "UNREACHABLE",
            "status_code": 0,
            "latency_ms": latency_ms,
            "sha256": None,
            "tls_verified": False,
            "retrieved_at": now,
            "message": f"Host unreachable: {type(exc).__name__}: {str(exc)[:180]}",
        }


def test_configured_database(custom_url: Optional[str] = None) -> Dict[str, Any]:
    """Executes a real SQL SELECT 1 check. Custom remote URLs are SSRF-guarded."""
    if custom_url:
        parsed = urlparse(custom_url)
        if parsed.scheme not in ("postgresql", "postgres", "postgresql+psycopg", "postgresql+psycopg2"):
            return {
                "success": False,
                "status": "INVALID_URL",
                "message": "Only postgresql:// URLs are permitted for external DB probes.",
            }
        host = parsed.hostname or ""
        port = parsed.port or 5432
        ok, reason = validate_db_host(host, port=port, allow_private=False)
        if not ok:
            return {
                "success": False,
                "status": "BLOCKED_BY_POLICY",
                "host": host,
                "port": port,
                "message": reason,
            }
        t0 = time.perf_counter()
        try:
            import psycopg

            with psycopg.connect(custom_url.replace("postgresql+psycopg://", "postgresql://"), connect_timeout=4) as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT 1, version();")
                    row = cur.fetchone()
            latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            return {
                "success": True,
                "status": "CONNECTED",
                "host": host,
                "port": port,
                "latency_ms": latency_ms,
                "query_verified": True,
                "server_version": str(row[1])[:80] if row else "unknown",
                "message": f"Real PostgreSQL SELECT 1 verified in {latency_ms:.2f}ms.",
            }
        except Exception as exc:
            latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            return {
                "success": False,
                "status": "CONNECTION_FAILED",
                "host": host,
                "port": port,
                "latency_ms": latency_ms,
                "query_verified": False,
                "message": f"Database query failed: {type(exc).__name__}: {str(exc)[:180]}",
            }

    # Test active configured DB via real SQLAlchemy SELECT 1
    t0 = time.perf_counter()
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        dialect = engine.dialect.name
        return {
            "success": True,
            "status": "CONNECTED",
            "dialect": dialect,
            "data_residency_region": settings.data_residency_region,
            "latency_ms": latency_ms,
            "query_verified": True,
            "message": f"Active {dialect} database SELECT 1 verified in {latency_ms:.2f}ms.",
        }
    except Exception as exc:
        return {
            "success": False,
            "status": "CONNECTION_FAILED",
            "query_verified": False,
            "message": f"Active database check failed: {exc}",
        }
