"""Comprehensive end-to-end test suite for DHARTI v2.0 FastAPI backend.

Covers auth & RBAC, district jurisdiction scoping, SSRF protection, PCI overlap
sweep-line regression, Act-specific workflow state machines (no gate skipping),
RFCTLARR Sec 30(3) award calculation, versioned Document Vault, official-format
bulk importers (RoR CSV, GeoJSON, KML, PFMS CSV), server-side MIS reports
(JSON/CSV/PDF), automated alerts, offline field survey idempotency & conflicts,
persistent SHA-256 audit chain integrity & tamper detection, and honest probes.
"""

from __future__ import annotations

import dataclasses
import hashlib
import hmac
import json
import math
import os
import subprocess
import sys
import tempfile
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from shapely.geometry import Polygon
from sqlalchemy import event, text
from sqlalchemy.exc import DBAPIError

# Configure isolated temporary SQLite database and vault before importing backend
_TMP_DIR = tempfile.TemporaryDirectory(prefix="dharti_test_")
# TEST_DATABASE_URL runs the same suite on PostgreSQL + PostGIS. It must be an empty database.
os.environ["DHARTI_DB_URL"] = (
    os.getenv("TEST_DATABASE_URL") or f"sqlite:///{Path(_TMP_DIR.name, 'test.db').as_posix()}"
)
os.environ["VAULT_LOCAL_DIR"] = str(Path(_TMP_DIR.name, "vault"))
os.environ["ENV_MODE"] = "development"
os.environ["ALLOW_DEV_SEED"] = "true"
os.environ["DHARTI_BOOTSTRAP_ADMIN_PASSWORD"] = "TestAdmin#2026"
os.environ["DHARTI_DEMO_PASSWORD"] = "TestDemo#2026"
os.environ["ALERT_SCAN_MINUTES"] = "0"  # tests run the scan themselves
os.environ["RATE_LIMIT_RPM"] = "10000"
os.environ["AUTH_RATE_LIMIT_RPM"] = "10000"

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend import alerts, assistant  # noqa: E402
from backend.alerts import scan_statutory_alerts  # noqa: E402
from backend.audit import verify_audit_chain  # noqa: E402
from backend.config import settings  # noqa: E402
from backend.db.models import Alert, AuditLogEntry, Award, CitizenGrievance, LgdDistrict, LgdVillage, NotificationQueue, Parcel, Payment, Proposal, StatutoryNotification  # noqa: E402
from backend.db.seed import seed_database  # noqa: E402
from backend.db.session import REQUEST_CONNECTIONS, SessionLocal, engine, init_db  # noqa: E402
from backend.forecast import forecast, stage_durations  # noqa: E402
from backend.imports import polygon_area_sqm  # noqa: E402
from backend.lifecycle import IST, add_months  # noqa: E402
from backend.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    with TestClient(app) as tc:
        yield tc
    engine.dispose()
    try:
        _TMP_DIR.cleanup()
    except Exception:
        pass


def _login(client: TestClient, email: str, password: str) -> str:
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def _auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_health_and_security_headers(client: TestClient):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "UP"
    assert body["database_connected"] is True
    assert body["data_residency_region"] == "ap-south-1"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"


def test_auth_login_rejects_bad_password_and_protects_routes(client: TestClient):
    assert client.post("/api/auth/login", json={"email": "admin@dharti.local", "password": "wrong"}).status_code == 401
    assert client.get("/api/auth/me").status_code == 401
    assert client.post("/api/proposals/submit", json={}).status_code == 401
    tok = _login(client, "admin@dharti.local", "TestAdmin#2026")
    me = client.get("/api/auth/me", headers=_auth_header(tok))
    assert me.status_code == 200
    assert me.json()["role"] == "ADMIN"
    # Logout revokes session
    client.post("/api/auth/logout", headers=_auth_header(tok))
    assert client.get("/api/auth/me", headers=_auth_header(tok)).status_code == 401


def test_ssrf_and_fake_online_elimination(client: TestClient):
    for bad_url in [
        "http://127.0.0.1:8080/api/health",
        "https://169.254.169.254/latest/meta-data/",
        "https://10.0.0.1/internal",
        "file:///etc/passwd",
        "https://evil.example.com/probe",
    ]:
        r = client.post("/api/connectors/test-service", json={"service": "TEST", "url": bad_url})
        assert r.status_code == 200
        assert r.json()["success"] is False
        assert r.json()["health_status"] == "BLOCKED_BY_POLICY"

    custom_db = {"url": "postgresql://u:p@127.0.0.1:5432/postgres"}
    assert client.post("/api/connectors/test-db", json=custom_db).status_code == 403
    tok = _login(client, "admin@dharti.local", "TestAdmin#2026")
    r_db = client.post("/api/connectors/test-db", json=custom_db, headers=_auth_header(tok))
    assert r_db.json()["success"] is False
    assert r_db.json()["status"] == "BLOCKED_BY_POLICY"

    r_live = client.post("/api/scraper/live-scrape")
    assert r_live.json()["success"] is False
    assert r_live.json()["status"] == "LIVE_SCRAPE_NOT_AVAILABLE"


def test_pci_overlap_blocked_parcel_regression(client: TestClient):
    r = client.post(
        "/api/pci/calculate",
        json={
            "corridor_length_km": 10.0,
            "parcels": [
                {"parcel_id": 1, "chainage_start_km": 0.0, "chainage_end_km": 10.0, "state": "ConstructionReady"},
                {"parcel_id": 2, "chainage_start_km": 4.0, "chainage_end_km": 6.0, "state": "InjunctionImposed"},
            ],
        },
    )
    assert r.status_code == 200
    body = r.json()
    assert abs(body["pci_percent"] - 40.0) < 0.1
    assert abs(body["max_continuous_frontage_km"] - 4.0) < 0.01
    assert abs(body["total_ready_km"] - 8.0) < 0.01
    assert abs(body["total_blocked_km"] - 2.0) < 0.01


def test_award_sec30_3_interest_land_only(client: TestClient):
    r = client.post(
        "/api/award/calculate",
        json={
            "circleRateSqm": 2500.0,
            "areaSqm": 17250.0,
            "ruralFactor": 1.5,
            "mangoTrees": 24,
            "mangoRate": 8500.0,
            "teakTrees": 10,
            "teakRate": 18000.0,
            "borewells": 2,
            "borewellRate": 185000.0,
            "structureValue": 450000.0,
            "interestMonths": 14,
        },
    )
    assert r.status_code == 200
    body = r.json()
    # 12% p.a. * 14/12 on multiplied land value 64,687,500 = 9,056,250 (NOT 9,224,810)
    assert abs(body["interest"] - 9056250.0) < 1.0
    assert "statutory_disclaimer" in body


def test_dual_act_legal_compliance_and_disclaimer(client: TestClient):
    # NH Act Section 3C (21-day limit) must FAIL at day 25 even in Python fallback
    r_nh = client.post(
        "/api/legal/compliance",
        json={"template_type": 5, "days_since_notification": 25},
    )
    assert r_nh.status_code == 200
    body = r_nh.json()
    assert body["limitation_compliant"] is False
    assert body["limitation_days_remaining"] == -4
    assert "National Highways Act" in body["primary_citation"]
    assert "DLSA" in body["disclaimer"]

    # Contradictions endpoint must detect stay + title mismatch + area discrepancy
    r_c = client.post(
        "/api/contradictions/evaluate",
        json={"parcel_id": 118, "ror_area_sqm": 4500, "cadastral_area_sqm": 4750, "ror_owner": "A", "field_claimant": "B", "has_active_stay": True},
    )
    assert r_c.status_code == 200
    assert r_c.json()["contradiction_count"] == 3

    # Distinct Kisan inputs must produce distinct SHA-256 digests
    k1 = client.post("/api/kisan/evaluate", json={"survey_no": "118/2A", "total_area_sqm": 17250, "acquired_area_sqm": 5000}).json()
    k2 = client.post("/api/kisan/evaluate", json={"survey_no": "101/1", "total_area_sqm": 20000, "acquired_area_sqm": 8000}).json()
    assert len(k1["audit_digest"]) == 64 and k1["audit_digest"] != k2["audit_digest"]

    # Serialized proposals include 5-gate status map matching proposal_gateway.js
    props = client.get("/api/proposals").json()["proposals"]
    assert len(props) > 0 and "gate_1" in props[0]["gates"] and "gate_5" in props[0]["gates"]


def test_workflow_state_machine_no_skip_and_jurisdiction(client: TestClient):
    agency_tok = _login(client, "nhai.piu@dharti.local", "TestDemo#2026")
    ka_collector = _login(client, "collector.blr-rural@dharti.local", "TestDemo#2026")
    gj_cala = _login(client, "cala.bharuch@dharti.local", "TestDemo#2026")

    # Submit two proposals rapidly -> unique collision-proof docket IDs
    sub_payload = {
        "project_name": "Test Solar Link",
        "sector": "RENEWABLE_ENERGY",
        "statutory_act": "NH_ACT_1956",
        "requiring_body": "Demo Agency",
        "sponsoring_ministry": "MNRE",
        "state": "Karnataka",
        "district": "Bengaluru Rural",
        "alignment_length_km": 4.0,
        "target_area_ha": 10.0,
        "budget_cr": 20.0,
    }
    r1 = client.post("/api/proposals/submit", json=sub_payload, headers=_auth_header(agency_tok))
    r2 = client.post("/api/proposals/submit", json=sub_payload, headers=_auth_header(agency_tok))
    assert r1.status_code == 201 and r2.status_code == 201
    d1, d2 = r1.json()["docket_id"], r2.json()["docket_id"]
    assert d1 != d2
    assert r1.json()["proposal"]["current_stage"] == "PROPOSAL_SUBMITTED"

    # Attempt to skip directly to Gate 5 MUST fail with 409
    skip = client.post(
        "/api/proposals/scrutiny",
        json={"docket_id": d1, "gate": 5, "action": "APPROVE", "remarks": "Try skip"},
        headers=_auth_header(ka_collector),
    )
    assert skip.status_code == 409

    # Gujarat CALA attempting to act on Karnataka docket MUST fail with 403
    wrong_dist = client.post(
        f"/api/proposals/{d1}/transition",
        json={"action": "APPROVE", "remarks": "Cross district attempt"},
        headers=_auth_header(gj_cala),
    )
    assert wrong_dist.status_code == 403

    # REJECT without reason fails with 409
    no_reason = client.post(
        f"/api/proposals/{d1}/transition",
        json={"action": "REJECT", "remarks": ""},
        headers=_auth_header(ka_collector),
    )
    assert no_reason.status_code == 409

    # Proper submission advance by authorized requiring body -> SCRUTINY
    ok_adv = client.post(
        f"/api/proposals/{d1}/transition",
        json={"action": "APPROVE", "remarks": "DPR complete and submitted for scrutiny"},
        headers=_auth_header(agency_tok),
    )
    assert ok_adv.status_code == 200
    assert ok_adv.json()["proposal"]["current_stage"] == "SCRUTINY"


def test_versioned_document_vault(client: TestClient):
    tok = _login(client, "admin@dharti.local", "TestAdmin#2026")
    r_v1 = client.post(
        "/api/documents/upload",
        data={"title": "Test Gazette", "doc_type": "GAZETTE", "project_id": "SYN-HWY-KA-001"},
        files={"file": ("gazette_v1.txt", b"version one content", "text/plain")},
        headers=_auth_header(tok),
    )
    assert r_v1.status_code == 201
    doc_uid = r_v1.json()["doc_uid"]
    sha_v1 = r_v1.json()["sha256"]

    r_v2 = client.post(
        "/api/documents/upload",
        data={"existing_doc_uid": doc_uid, "change_note": "Corrigendum"},
        files={"file": ("gazette_v2.txt", b"version two content", "text/plain")},
        headers=_auth_header(tok),
    )
    assert r_v2.status_code == 201
    assert r_v2.json()["version_number"] == 2
    assert r_v2.json()["sha256"] != sha_v1

    dl_v1 = client.get(f"/api/documents/{doc_uid}/download?version=1", headers=_auth_header(tok))
    assert dl_v1.status_code == 200
    assert dl_v1.content == b"version one content"
    assert dl_v1.headers["x-dharti-sha256"] == sha_v1

    # Disallowed executable extension rejected
    bad = client.post(
        "/api/documents/upload",
        data={"title": "Evil"},
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
        headers=_auth_header(tok),
    )
    assert bad.status_code == 400


def test_bulk_importers_ror_geojson_kml_pfms(client: TestClient):
    tok = _login(client, "admin@dharti.local", "TestAdmin#2026")
    # RoR CSV with co-owner shares and an area-variance quarantine row
    ror_csv = (
        "survey_number,ror_area_sqm,polygon_area_sqm,chainage_start_km,chainage_end_km,owners,bank_account\n"
        "501/1,1000,1002,2.4,2.6,Asha Devi:50;Ravi Kumar:50,123456789012\n"
        "502/1,1000,1250,2.6,2.8,Sohan Lal:100,987654321098\n"
    ).encode("utf-8")
    r_ror = client.post(
        "/api/imports/ror-csv",
        data={"project_id": "SYN-HWY-KA-001"},
        files={"file": ("ror.csv", ror_csv, "text/csv")},
        headers=_auth_header(tok),
    )
    assert r_ror.status_code == 201
    assert r_ror.json()["records_accepted"] == 1
    assert r_ror.json()["records_quarantined"] == 1

    # Verify DPDP masking on bank_account returned by API
    parcels = client.get("/api/projects/SYN-HWY-KA-001/parcels", headers=_auth_header(tok)).json()["parcels"]
    p501 = next(p for p in parcels if p["survey_number"] == "501/1")
    assert len(p501["owners"]) == 2
    assert p501["owners"][0]["bank_account_masked"] == "XXXXXXXX9012"

    # GeoJSON with 1 valid polygon + 1 self-intersecting bowtie polygon
    geojson = """{
      "type": "FeatureCollection",
      "features": [
        {"type": "Feature", "properties": {"survey_number": "G-1"}, "geometry": {"type": "Polygon", "coordinates": [[[77.70,13.20],[77.71,13.20],[77.71,13.21],[77.70,13.21],[77.70,13.20]]]}},
        {"type": "Feature", "properties": {"survey_number": "G-BAD"}, "geometry": {"type": "Polygon", "coordinates": [[[77.70,13.20],[77.71,13.21],[77.71,13.20],[77.70,13.21],[77.70,13.20]]]}}
      ]
    }""".encode("utf-8")
    r_geo = client.post(
        "/api/imports/geojson",
        data={"project_id": "SYN-HWY-KA-001"},
        files={"file": ("parcels.geojson", geojson, "application/geo+json")},
        headers=_auth_header(tok),
    )
    assert r_geo.status_code == 201
    assert r_geo.json()["records_accepted"] == 1
    assert r_geo.json()["records_quarantined"] == 1

    # KML import (and XXE rejection)
    kml = b"""<kml xmlns="http://www.opengis.net/kml/2.2"><Document><Placemark><name>KM-1</name><Polygon><outerBoundaryIs><LinearRing><coordinates>77.70,13.20 77.71,13.20 77.71,13.21 77.70,13.20</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></Document></kml>"""
    r_kml = client.post(
        "/api/imports/kml",
        data={"project_id": "SYN-HWY-KA-001"},
        files={"file": ("a.kml", kml, "application/vnd.google-earth.kml+xml")},
        headers=_auth_header(tok),
    )
    assert r_kml.status_code == 201
    assert r_kml.json()["records_accepted"] == 1

    bad_kml = b"""<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><kml/>"""
    r_xxe = client.post(
        "/api/imports/kml",
        data={"project_id": "SYN-HWY-KA-001"},
        files={"file": ("xxe.kml", bad_kml, "application/vnd.google-earth.kml+xml")},
        headers=_auth_header(tok),
    )
    assert r_xxe.json()["records_rejected"] == 1

    # PFMS CSV reconciliation
    pfms = b"mandate_id,survey_number,sanctioned_amount_inr,disbursed_amount_inr,utr,status\nM-501,501/1,500000,500000,SBIN000123456,SETTLED\n"
    r_pfms = client.post(
        "/api/imports/pfms-csv",
        data={"project_id": "SYN-HWY-KA-001"},
        files={"file": ("pfms.csv", pfms, "text/csv")},
        headers=_auth_header(tok),
    )
    assert r_pfms.status_code == 201
    assert r_pfms.json()["records_accepted"] == 1


def test_mis_reports_alerts_field_sync_and_audit_chain(client: TestClient):
    tok = _login(client, "admin@dharti.local", "TestAdmin#2026")

    # Server-generated MIS reports (JSON, CSV, PDF)
    assert client.get("/api/reports/mis?format=json").json()["source"] == "LIVE_DATABASE"
    r_csv = client.get("/api/reports/mis?format=csv")
    assert r_csv.status_code == 200 and b"project_id,project_name" in r_csv.content
    r_pdf = client.get("/api/reports/mis?format=pdf")
    assert r_pdf.status_code == 200 and r_pdf.content.startswith(b"%PDF-1.4")

    # Alerts & dry-run notification queue
    scan = client.post("/api/alerts/scan", headers=_auth_header(tok))
    assert scan.status_code == 200 and scan.json()["total_open_alerts"] >= 1
    enq = client.post(
        "/api/notifications/enqueue",
        json={"channel": "SMS_DLT", "recipient": "+919999999999", "subject": "Deadline", "body": "Test"},
        headers=_auth_header(tok),
    )
    assert enq.status_code == 201
    disp = client.post("/api/notifications/dispatch", headers=_auth_header(tok))
    assert disp.json()["dry_run"] >= 1

    # Offline field survey idempotency & conflict detection
    uid = str(uuid.uuid4())
    past = (datetime.now(timezone.utc) - timedelta(days=30)).isoformat()
    db = SessionLocal()
    parcel = db.query(Parcel).filter(Parcel.project_id == "SYN-HWY-KA-001").first()
    pid = parcel.id
    db.close()

    sv1 = client.post(
        "/api/field-surveys",
        json={
            "client_uuid": uid,
            "project_id": "SYN-HWY-KA-001",
            "parcel_id": pid,
            "latitude": 13.1986,
            "longitude": 77.7066,
            "gps_accuracy_m": 2.5,
            "remarks": "Offline capture",
            "captured_at": datetime.now(timezone.utc).isoformat(),
            "base_updated_at": past,
        },
        headers=_auth_header(tok),
    )
    assert sv1.status_code == 201
    assert sv1.json()["sync_status"] == "CONFLICT"
    sv_dup = client.post(
        "/api/field-surveys",
        json={
            "client_uuid": uid,
            "project_id": "SYN-HWY-KA-001",
            "parcel_id": pid,
            "latitude": 13.1986,
            "longitude": 77.7066,
            "captured_at": datetime.now(timezone.utc).isoformat(),
        },
        headers=_auth_header(tok),
    )
    assert sv_dup.json()["idempotent_replay"] is True

    # Persistent SHA-256 audit chain integrity
    verify_ok = client.get("/api/audit/verify", headers=_auth_header(tok)).json()
    assert verify_ok["valid"] is True and verify_ok["checked_count"] >= 5


def test_audit_log_rejects_or_exposes_tampering(client: TestClient):
    def edit_first(db):
        db.query(AuditLogEntry).filter(AuditLogEntry.sequence_no == 1).update({"action": "TAMPERED_RECORD"})

    def delete_newest(db):
        last = db.query(AuditLogEntry).order_by(AuditLogEntry.sequence_no.desc()).first()
        db.query(AuditLogEntry).filter(AuditLogEntry.id == last.id).delete()

    for tamper in (edit_first, delete_newest):
        with SessionLocal() as db:
            if engine.dialect.name == "postgresql":
                with pytest.raises(DBAPIError, match="append-only"):
                    tamper(db)
            else:
                tamper(db)
                db.flush()
                assert verify_audit_chain(db)["valid"] is False
            db.rollback()
            assert verify_audit_chain(db)["valid"] is True


def test_simultaneous_logins_keep_the_audit_chain_intact(client: TestClient):
    def login(_):
        return client.post(
            "/api/auth/login", json={"email": "admin@dharti.local", "password": "TestAdmin#2026"}
        ).status_code

    in_use, peak = set(), []

    def checkout(_conn, record, _proxy):
        in_use.add(id(record))
        peak.append(len(in_use))

    def checkin(_conn, record):
        in_use.discard(id(record))

    event.listen(engine, "checkout", checkout)
    event.listen(engine, "checkin", checkin)
    try:
        with ThreadPoolExecutor(max_workers=60) as pool:
            assert set(pool.map(login, range(60))) == {200}
    finally:
        event.remove(engine, "checkout", checkout)
        event.remove(engine, "checkin", checkin)
    # Requests over the limit wait outside the pool. Waiting inside it takes every worker thread.
    assert max(peak) <= REQUEST_CONNECTIONS
    with SessionLocal() as db:
        assert verify_audit_chain(db)["valid"] is True


def test_district_officer_cannot_reach_other_districts(client: TestClient):
    admin = _auth_header(_login(client, "admin@dharti.local", "TestAdmin#2026"))
    gujarat = _auth_header(_login(client, "cala.bharuch@dharti.local", "TestDemo#2026"))

    doc_uid = client.post(
        "/api/documents/upload",
        data={"title": "Karnataka only", "project_id": "SYN-HWY-KA-001"},
        files={"file": ("a.txt", b"private", "text/plain")},
        headers=admin,
    ).json()["doc_uid"]
    assert client.get(f"/api/documents/{doc_uid}/download", headers=gujarat).status_code == 403
    assert client.get(f"/api/documents/{doc_uid}/versions", headers=gujarat).status_code == 403
    new_version = client.post(
        "/api/documents/upload",
        data={"existing_doc_uid": doc_uid},
        files={"file": ("b.txt", b"replaced", "text/plain")},
        headers=gujarat,
    )
    assert new_version.status_code == 403
    assert doc_uid not in client.get("/api/documents", headers=gujarat).text
    for path in ("/api/households", "/api/alerts", "/api/imports/jobs", "/api/field-surveys"):
        assert client.get(path, headers=admin).status_code == 200, path
        listing = client.get(path, headers=gujarat)
        assert listing.status_code == 200, path
        assert "SYN-HWY-KA-001" not in listing.text, path


def test_personal_data_needs_an_official_login(client: TestClient):
    client.cookies.clear()  # earlier logins left a session cookie
    for path in ("/api/households", "/api/alerts", "/api/audit/verify", "/api/notifications"):
        assert client.get(path).status_code == 401, path
    for parcels in (
        client.get("/api/projects/SYN-HWY-KA-001/parcels").json()["parcels"],
        client.get("/api/parcels").json()["parcels"],
    ):
        assert parcels
        assert not any(p.get("owners") for p in parcels)
        assert not any("owner_name" in p for p in parcels)


def test_file_content_must_match_extension(client: TestClient):
    tok = _login(client, "admin@dharti.local", "TestAdmin#2026")
    r = client.post(
        "/api/documents/upload",
        data={"title": "Fake"},
        files={"file": ("order.pdf", b"<script>alert(1)</script>", "application/pdf")},
        headers=_auth_header(tok),
    )
    assert r.status_code == 400


def test_uploads_are_refused_when_storage_would_lose_them(client: TestClient, monkeypatch):
    tok = _login(client, "admin@dharti.local", "TestAdmin#2026")
    monkeypatch.setattr(settings, "env_mode", "production")
    r = client.post(
        "/api/documents/upload",
        data={"title": "Order"},
        files={"file": ("order.txt", b"text", "text/plain")},
        headers=_auth_header(tok),
    )
    assert r.status_code == 503


def test_hindi_filename_can_be_downloaded(client: TestClient):
    auth = _auth_header(_login(client, "admin@dharti.local", "TestAdmin#2026"))
    doc = client.post(
        "/api/documents/upload", data={"title": "आदेश"}, files={"file": ("आदेश.txt", b"text", "text/plain")}, headers=auth
    ).json()
    assert client.get(f"/api/documents/{doc['doc_uid']}/download", headers=auth).content == b"text"


def _import(client: TestClient, kind: str, content: str, project: str = "SYN-HWY-KA-001") -> dict:
    tok = _login(client, "admin@dharti.local", "TestAdmin#2026")
    r = client.post(
        f"/api/imports/{kind}",
        data={"project_id": project},
        files={"file": ("upload.txt", content.encode(), "text/plain")},
        headers=_auth_header(tok),
    )
    assert r.status_code == 201, r.text
    return r.json()


def _parcel(survey_number: str) -> Parcel:
    with SessionLocal() as db:
        return db.query(Parcel).filter(Parcel.survey_number == survey_number).one()


def test_polygon_area_is_measured_on_the_ellipsoid():
    # Reference: area between latitudes on WGS84, R2 from the authalic sphere formula.
    e2 = 0.00669437999014
    a = 6378137.0
    e = math.sqrt(e2)

    def zone(lat):
        x = e * math.sin(math.radians(lat))
        return math.sin(math.radians(lat)) / (1 - x * x) + math.atanh(x) / e

    for lat in (10.0, 23.0, 34.0):
        expected = a * a * (1 - e2) / 2 * math.radians(0.001) * (zone(lat + 0.001) - zone(lat))
        square = Polygon([(77, lat), (77.001, lat), (77.001, lat + 0.001), (77, lat + 0.001)])
        assert polygon_area_sqm(square) == pytest.approx(expected, rel=1e-5)


def test_imports_never_invent_values_and_join_on_survey_number(client: TestClient):
    job = _import(client, "ror-csv", "survey_number,area_sqm,owners\n901/1,9000,Asha Devi\n")
    assert job["records_accepted"] == 1
    parcel = _parcel("901/1")
    assert parcel.ulpin is None and parcel.chainage_start_km is None

    # The polygon for the same survey updates that parcel, and the area mismatch is caught.
    ring = "[[77.70,13.20],[77.701,13.20],[77.701,13.201],[77.70,13.201],[77.70,13.20]]"
    feature = (
        '{"type":"Feature","properties":{"survey_number":"901/1"},'
        '"geometry":{"type":"Polygon","coordinates":[%s]}}' % ring
    )
    assert _import(client, "geojson", feature)["records_quarantined"] == 1
    joined = _parcel("901/1")
    assert joined.id == parcel.id
    assert joined.ror_area_sqm == 9000 and joined.polygon_area_sqm == pytest.approx(12000, rel=0.02)

    swapped = feature.replace("77.70", "13.20")
    assert _import(client, "geojson", swapped)["records_rejected"] == 1


def test_import_cannot_change_another_projects_parcel(client: TestClient):
    with SessionLocal() as db:
        other = db.query(Parcel).filter(Parcel.project_id != "SYN-HWY-KA-001").first()
    job = _import(client, "ror-csv", f"survey_number,area_sqm,parcel_code\nX,1,{other.parcel_code}\n")
    assert job["records_rejected"] == 1
    with SessionLocal() as db:
        assert db.get(Parcel, other.id).ror_area_sqm == other.ror_area_sqm


def test_one_bad_row_does_not_lose_the_rest(client: TestClient):
    job = _import(
        client,
        "ror-csv",
        "survey_number,area_sqm,owners\n911,nan,A\n912,1000,A:60;B:60\n913,1000,A\n913,1000,B\n914,1000,B\n",
    )
    assert (job["records_accepted"], job["records_rejected"]) == (2, 3)


def test_payments_add_up_and_cannot_exceed_the_sanction(client: TestClient):
    _import(client, "ror-csv", "survey_number,area_sqm,sanctioned_amount_inr\n921,1000,5400000\n")
    header = "mandate_id,survey_number,sanctioned_amount_inr,disbursed_amount_inr,utr,status\n"
    both = header + "P-1,921,2000000,2000000,UTR1,SETTLED\nP-2,921,3400000,3400000,UTR2,SETTLED\n"
    assert _import(client, "pfms-csv", both)["records_accepted"] == 2
    assert _parcel("921").disbursed_amount_inr == 5400000
    _import(client, "pfms-csv", both)  # the same file again changes nothing
    assert _parcel("921").disbursed_amount_inr == 5400000

    extra = _import(client, "pfms-csv", header + "P-3,921,1,1,UTR3,SETTLED\n")
    assert extra["records_quarantined"] == 1
    assert _import(client, "pfms-csv", header + "P-4,921,1,1,,SETTLED\n")["records_rejected"] == 1
    _import(client, "pfms-csv", header + "P-2,921,3400000,3400000,UTR2,FAILED\n")
    assert _parcel("921").disbursed_amount_inr == 2000000


class _Acquisition:
    """Drives one proposal through the API as an administrator."""

    def __init__(self, client: TestClient, act: str):
        self.client = client
        self.auth = _auth_header(_login(client, "admin@dharti.local", "TestAdmin#2026"))
        self.docket = self.post(
            "/api/proposals/submit",
            project_name=f"Lifecycle {act}", sector="HIGHWAY", statutory_act=act, requiring_body="Agency",
            sponsoring_ministry="Ministry", state="Karnataka", district="Bengaluru Rural",
            alignment_length_km=2, target_area_ha=1, budget_cr=5,
        )["docket_id"]
        self.approve()
        self.project = self.approve()["proposal"]["project_id"]

    def post(self, path: str, expect: tuple = (200, 201), **body) -> dict:
        r = self.client.post(path, json=body, headers=self.auth)
        assert r.status_code in (expect if isinstance(expect, tuple) else (expect,)), r.text
        return r.json()

    def record(self, what: str, expect: tuple = (200, 201), **body) -> dict:
        return self.post(f"/api/projects/{self.project}/{what}", expect, **body)

    def approve(self, expect: tuple = (200, 201)) -> dict:
        return self.post(f"/api/proposals/{self.docket}/transition", expect, action="APPROVE", remarks="Checked")

    def notify(self, kind: str, days: int, expect: tuple = (200, 201), **extra) -> dict:
        ref = f"{kind}-{uuid.uuid4().hex[:6]}"
        return self.record(
            "notifications", expect, kind=kind, notification_ref=ref, title="Gazette", published_on=_days_ago(days), **extra
        )

    def award(self, code: str, days: int, expect: tuple = (200, 201), **extra) -> dict:
        body = {"market_rate_sqm": 1000, "multiplication_factor": 1.5, "assets_value_inr": 100000, **extra}
        return self.record(
            "awards", expect, parcel_code=code, award_ref=f"AW-{uuid.uuid4().hex[:6]}", award_date=_days_ago(days), **body
        )

    def lifecycle(self) -> dict:
        return self.client.get(f"/api/projects/{self.project}/lifecycle", headers=self.auth).json()


def _days_ago(days: int) -> str:
    return str((datetime.now(IST) - timedelta(days=days)).date())


def test_highway_acquisition_needs_every_record_from_proposal_to_possession(client: TestClient):
    case = _Acquisition(client, "NH_ACT_1956")
    case.approve(409)  # no parcels or notification yet
    _import(client, "ror-csv", "survey_number,area_sqm,parcel_code\nL1,1000,L1\nL2,1000,L2\nL3,1000,L3\n", case.project)
    case.notify("PRELIMINARY", 300)
    case.approve()

    # Objections: only inside 21 days, heard before being decided, and all decided before moving on.
    late = {"complainant_name": "Asha", "summary": "My house stands here", "parcel_code": "L3"}
    case.record("objections", 409, filed_on=_days_ago(278), **late)
    ref = case.record("objections", filed_on=_days_ago(279), **late)["docket_ref"]
    case.approve(409)
    decision = {"outcome": "ALLOWED", "order_ref": "ORD-1", "reasons": "Dwelling house, alternative available"}
    case.post(f"/api/objections/{ref}/decision", 409, **decision)
    case.post(f"/api/objections/{ref}/hearing", hearing_at=_days_ago(270) + "T10:00:00")
    case.post(f"/api/objections/{ref}/decision", **decision)
    case.approve()

    case.notify("DECLARATION", 290, 409)  # inside the objection period
    case.notify("DECLARATION", 200)
    case.approve()

    # 1000 sqm x 1000 x 1.5 = 15 lakh land + 1 lakh assets, 100% solatium, 12% a year on land for 200 days
    award = case.award("L1", 100)
    assert award["total_award_inr"] == pytest.approx(3_200_000 + 1_500_000 * 0.12 * 200 / 365, abs=0.01)
    case.award("L1", 100, 409)
    corrected = case.award("L1", 100, correction_reason="Assets were counted twice", assets_value_inr=0)
    case.award("L3", 100, 409)  # excluded by the objection order
    case.approve(409)
    second = case.award("L2", 100)
    case.approve()

    pay = "mandate_id,parcel_code,sanctioned_amount_inr,disbursed_amount_inr,utr,status\n"
    pay += f"LC-1,L1,{corrected['total_award_inr']},{corrected['total_award_inr']},U1,SETTLED\n"
    _import(client, "pfms-csv", pay, case.project)
    case.approve(409)
    handover = {"panchnama_ref": "PAN-1", "handed_over_to": "NHAI", "handed_over_on": _days_ago(1)}
    case.record("possession", 409, parcel_code="L2", notice_served_on=_days_ago(90), **handover)  # unpaid
    case.record("possession", 409, parcel_code="L1", notice_served_on=_days_ago(30), **handover)  # short notice
    case.record("possession", parcel_code="L1", notice_served_on=_days_ago(90), **handover)
    pay += f"LC-2,L2,{second['total_award_inr']},{second['total_award_inr']},U2,SETTLED\n"
    _import(client, "pfms-csv", pay, case.project)
    case.approve()
    case.approve(409)
    case.record("possession", parcel_code="L2", notice_served_on=_days_ago(90), **handover)
    closed = case.approve()["proposal"]
    assert closed["status"] == "CLOSED"
    summary = case.lifecycle()
    assert summary["status"] == "COMPLETED" and len(summary["possession"]) == 2
    case.record("possession", 409, parcel_code="L2", notice_served_on=_days_ago(90), **handover)


def test_legal_time_limits_run_from_publication_and_pause_for_stays(client: TestClient):
    case = _Acquisition(client, "NH_ACT_1956")
    _import(client, "ror-csv", "survey_number,area_sqm\nT1,1000\n", case.project)
    case.notify("PRELIMINARY", 400)
    case.approve()
    case.approve()
    case.notify("DECLARATION", 1, 409)  # more than a year after Section 3A, and the Act allows no extension
    stay = case.record("court-stays", case_ref="WP 1/2026", court_name="High Court", stayed_from=_days_ago(200))
    due_while_stayed = case.lifecycle()["case"]["due_on"]
    assert due_while_stayed > _days_ago(-100)
    case.post(f"/api/court-stays/{stay['id']}/vacate", vacated_on=_days_ago(150), order_ref="ORD-9")
    published = datetime.now(IST) - timedelta(days=400)
    expected = add_months(published, 12).astimezone(IST) + timedelta(days=50)
    assert case.lifecycle()["case"]["due_on"] == str(expected.date())
    case.notify("DECLARATION", 1)


def test_late_railway_award_pays_for_the_delay_then_lapses(client: TestClient):
    case = _Acquisition(client, "RAILWAYS_ACT_1989")
    _import(client, "ror-csv", "survey_number,area_sqm\nR1,1000\n", case.project)
    case.notify("PRELIMINARY", 800)
    case.approve()
    case.approve()
    case.notify("DECLARATION", 700)
    case.approve()
    code = f"{case.project}-SY-R1"
    case.award(code, 100, 409, extension_order_ref="REASONS-1")  # 600 days: beyond 18 months
    case.award(code, 290, 409)  # late, no reasons recorded
    award = case.award(code, 290, extension_order_ref="REASONS-1")  # 410 days: two months begun
    assert award["delay_compensation_inr"] == pytest.approx(award["total_award_inr"] * 0.10 / 1.10, abs=0.01)


def test_lifecycle_records_respect_role_and_district(client: TestClient):
    case = _Acquisition(client, "NH_ACT_1956")
    gujarat = _auth_header(_login(client, "cala.bharuch@dharti.local", "TestDemo#2026"))
    agency = _auth_header(_login(client, "nhai.piu@dharti.local", "TestDemo#2026"))
    body = {"kind": "PRELIMINARY", "notification_ref": "N-1", "title": "Gazette", "published_on": _days_ago(5)}
    url = f"/api/projects/{case.project}"
    for who in (gujarat, agency):
        assert client.post(f"{url}/notifications", json=body, headers=who).status_code == 403
    assert client.get(f"{url}/lifecycle", headers=gujarat).status_code == 403
    client.cookies.clear()
    assert client.post(f"{url}/notifications", json=body).status_code == 401
    future = {**body, "published_on": _days_ago(-2)}
    _import(client, "ror-csv", "survey_number,area_sqm\nF1,1000\n", case.project)
    assert client.post(f"{url}/notifications", json=future, headers=case.auth).status_code == 422


def test_vulnerable_household_blocks_the_award_stage(client: TestClient):
    case = _Acquisition(client, "NH_ACT_1956")
    _import(client, "ror-csv", "survey_number,area_sqm\nV1,1000\n", case.project)
    code = case.record("households", head_name="Sita", category="Artisan", is_vulnerable=True)["household_code"]
    case.notify("PRELIMINARY", 100)
    case.approve()
    case.approve()
    case.notify("DECLARATION", 50)
    assert "vulnerable" in case.approve(409)["detail"]
    case.post(f"/api/households/{code}/entitlements", entitlement_type="HOUSING_UNIT", amount_inr=130000)
    case.approve()


def test_alerts_close_reopen_and_reach_the_district_officer(client: TestClient, monkeypatch):
    admin = _auth_header(_login(client, "admin@dharti.local", "TestAdmin#2026"))
    client.cookies.clear()

    def scan(has_stay=None):
        with SessionLocal() as db:
            parcel = db.query(Parcel).filter(Parcel.district == "Bengaluru Rural").order_by(Parcel.id).first()
            if has_stay is not None:
                parcel.has_court_stay = has_stay
                db.commit()
            scan_statutory_alerts(db)
            alert = db.query(Alert).filter(Alert.dedup_key == f"COURT_STAY:{parcel.parcel_code}").first()
            emails = [] if not alert else db.query(NotificationQueue).filter_by(alert_id=alert.id, channel="EMAIL").all()
            return alert and (alert.id, alert.status), [(m.recipient, m.status) for m in emails]

    scan(False)
    (alert_id, status), emails = scan(True)
    assert status == "OPEN"
    assert emails and {r for r, _ in emails} == {"collector.blr-rural@dharti.local"}
    assert client.post(f"/api/alerts/{alert_id}/acknowledge", headers=admin).status_code == 200
    assert client.post(f"/api/alerts/{alert_id}/acknowledge", headers=admin).status_code == 409
    assert scan() == ((alert_id, "ACKNOWLEDGED"), emails)  # still there: no second email
    assert scan(False)[0] == (alert_id, "RESOLVED")
    assert scan(True)[0] == (alert_id, "OPEN")
    outsider = _auth_header(_login(client, "cala.bharuch@dharti.local", "TestDemo#2026"))
    client.cookies.clear()
    assert client.post(f"/api/alerts/{alert_id}/acknowledge", headers=outsider).status_code == 403
    scan(False)


def test_email_api_sends_once_and_retries_after_a_wait(client: TestClient, monkeypatch):
    calls = []

    def fake_post(url, **kwargs):
        calls.append(kwargs["json"]["to"][0])
        return httpx.Response(500 if len(calls) == 1 else 200, request=httpx.Request("POST", url))

    monkeypatch.setattr(alerts.httpx, "post", fake_post)
    monkeypatch.setattr(alerts, "settings", dataclasses.replace(alerts.settings, email_api_key="test-key"))
    with SessionLocal() as db:
        db.query(NotificationQueue).filter_by(status="QUEUED").update({"status": "DRY_RUN"})
        db.commit()
        item = alerts.enqueue_notification(db, channel="EMAIL", recipient="a@example.org", subject="S", body="B")
        assert alerts.dispatch_pending_notifications(db)["failed"] == 1
        assert alerts.dispatch_pending_notifications(db)["processed"] == 0  # waits before trying again
        item.next_retry_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
        assert alerts.dispatch_pending_notifications(db)["sent"] == 1
        assert alerts.dispatch_pending_notifications(db)["processed"] == 0
        db.refresh(item)
        assert item.status == "SENT" and item.attempts == 2 and item.last_error is None
    assert calls == ["a@example.org"] * 2


def test_landowner_grievance_is_answered_and_tracked(client: TestClient):
    client.cookies.clear()
    body = {"project_id": "SYN-HWY-KA-001", "survey_number": "118/2A", "applicant_name": "Ramesh", "phone": "+91 98765 43210",
            "category": "Area mismatch", "description": "The recorded area is smaller than my field."}
    assert client.post("/api/grievances", json={**body, "phone": "12345"}).status_code == 422
    assert client.post("/api/grievances", json={**body, "project_id": "NO-SUCH-PROJECT"}).status_code == 404
    filed = client.post("/api/grievances", json=body)
    assert filed.status_code == 201 and "phone" not in filed.json() and "applicant_name" not in filed.json()
    ref = filed.json()["grievance_ref"]
    track = {"grievance_ref": ref, "phone": "9876543210"}
    assert client.post("/api/grievances/track", json={**track, "phone": "9876543211"}).status_code == 404
    assert client.get("/api/grievances").status_code == 401

    def officer(email):
        headers = _auth_header(_login(client, email, "TestDemo#2026"))
        client.cookies.clear()
        return headers

    outsider, collector = officer("cala.bharuch@dharti.local"), officer("collector.blr-rural@dharti.local")
    answer = {"reply": "The tehsildar will measure it again on Monday.", "status": "RESOLVED"}
    assert ref not in client.get("/api/grievances", headers=outsider).text
    assert client.post(f"/api/grievances/{ref}/reply", json=answer, headers=outsider).status_code == 403
    assert client.get("/api/grievances", headers=collector).json()["grievances"][0]["phone"] == "9876543210"

    with SessionLocal() as db:
        db.query(CitizenGrievance).filter_by(grievance_ref=ref).update({"due_at": datetime.now(timezone.utc) - timedelta(days=1)})
        db.commit()
        scan_statutory_alerts(db)
        alert = db.query(Alert).filter_by(dedup_key=f"GRIEVANCE:{ref}").one()
        assert alert.status == "OPEN" and "Ramesh" not in alert.message
        assert client.post(f"/api/grievances/{ref}/reply", json=answer, headers=collector).status_code == 200
        assert client.post(f"/api/grievances/{ref}/reply", json=answer, headers=collector).status_code == 409
        scan_statutory_alerts(db)
        db.refresh(alert)
        assert alert.status == "RESOLVED"
        assert db.query(NotificationQueue).filter_by(channel="SMS_DLT", recipient="9876543210").count() == 1
    tracked = client.post("/api/grievances/track", json=track).json()
    assert tracked["status"] == "RESOLVED" and tracked["reply"] == answer["reply"]


def test_officer_closes_a_field_survey_conflict(client: TestClient):
    headers = _auth_header(_login(client, "collector.blr-rural@dharti.local", "TestDemo#2026"))
    client.cookies.clear()
    parcel = client.get("/api/projects/SYN-HWY-KA-001/parcels", headers=headers).json()["parcels"][0]
    survey = {"project_id": "SYN-HWY-KA-001", "parcel_id": parcel["id"], "latitude": 13.2, "longitude": 77.7,
              "captured_at": "2026-12-01T10:00:00Z"}

    def send(uid, base):
        return client.post("/api/field-surveys", headers=headers, json={**survey, "client_uuid": uid, "base_updated_at": base}).json()

    assert send("fresh-survey-1", parcel["updated_at"])["sync_status"] == "SYNCED"
    assert send("stale-survey-1", "2020-01-01T00:00:00Z")["sync_status"] == "CONFLICT"
    url = "/api/field-surveys/stale-survey-1/resolve"
    decision = {"decision": "ACCEPTED", "reason": "Checked against the site photo"}
    assert client.post(url, json=decision, headers=headers).json()["sync_status"] == "ACCEPTED"
    assert client.post(url, json=decision, headers=headers).status_code == 409


def test_delay_forecast_learns_from_finished_cases(client: TestClient):
    case = _Acquisition(client, "STATE_ACT")
    view = case.lifecycle()["forecast"]
    assert view["risk"] == "LOW" and view["basis"].startswith("Department targets")
    with SessionLocal() as db:
        proposal = db.query(Proposal).filter_by(docket_id=case.docket).one()
        usual = {("STATE_ACT", "PRELIM_NOTICE"): [100.0, 120.0, 400.0]}
        learned = forecast(db, proposal, usual)
        expected = datetime.now(IST) + timedelta(days=120)
        assert abs((date.fromisoformat(learned["stage_done_by"]) - expected.date()).days) <= 1
        assert learned["basis"].startswith("1 of ")
        assert ("STATE_ACT", "SCRUTINY") in stage_durations(db)

    highway = _Acquisition(client, "NH_ACT_1956")
    _import(client, "ror-csv", "survey_number,area_sqm\nF1,1000\n", highway.project)
    highway.notify("PRELIMINARY", 300)
    highway.approve()
    highway.approve()
    view = highway.lifecycle()["forecast"]  # a 365-day target with 65 days left
    assert view["risk"] == "HIGH" and "after its legal limit" in view["reasons"][0]
    with SessionLocal() as db:
        scan_statutory_alerts(db)
        assert db.query(Alert).filter_by(alert_type="DELAY_RISK", project_id=highway.project, status="OPEN").count() == 1
    ranked = client.get("/api/forecasts", headers=highway.auth).json()["forecasts"]
    assert ranked[0]["risk"] == "HIGH" and highway.project in [v["project_id"] for v in ranked]
    highway.record("court-stays", case_ref="WP 7/2026", court_name="High Court", stayed_from=_days_ago(5))
    assert highway.lifecycle()["forecast"]["closes_by"] is None


def test_assistant_and_whatsapp_answer_from_the_database(client: TestClient, monkeypatch):
    client.cookies.clear()
    _import(client, "ror-csv", "survey_number,area_sqm,owners,sanctioned_amount_inr\n777/2A,1250,Secret Name,1234567\n")
    client.cookies.clear()
    said = client.post("/api/assistant/ask", json={"text": "Sy No. 777/2a का मुआवजा?"}).json()
    assert said["found"] and "12,34,567" in said["reply"] and "Secret" not in said["reply"]
    assert client.post("/api/assistant/ask", json={"text": "999999/9"}).json()["found"] is False

    filed = client.post("/api/grievances", json={
        "project_id": "SYN-HWY-KA-001", "applicant_name": "Sita", "phone": "9123456780", "category": "Payment",
        "description": "My payment has not arrived."}).json()
    ref = filed["grievance_ref"]
    assert client.post("/api/assistant/ask", json={"text": ref}).json()["found"] is False  # no proof of the phone

    sent = []

    def fake_post(url, **kwargs):
        sent.append(kwargs["json"])
        return httpx.Response(200, request=httpx.Request("POST", url))

    live = dataclasses.replace(
        settings, whatsapp_api_url="https://example.org/messages", whatsapp_token="t", whatsapp_app_secret="s", whatsapp_verify_token="v"
    )
    monkeypatch.setattr(alerts, "settings", live)
    monkeypatch.setattr(assistant, "settings", live)
    monkeypatch.setattr(alerts.httpx, "post", fake_post)
    hook = "/api/whatsapp/webhook"
    hub = {"hub.mode": "subscribe", "hub.challenge": "42"}
    assert client.get(hook, params={**hub, "hub.verify_token": "v"}).text == "42"
    assert client.get(hook, params={**hub, "hub.verify_token": "x"}).status_code == 403

    def message(mid, sender):
        item = {"id": mid, "from": sender, "type": "text", "text": {"body": f"{ref} ?"}}
        return json.dumps({"entry": [{"changes": [{"value": {"messages": [item]}}]}]}).encode()

    def post(body):
        sign = "sha256=" + hmac.new(b"s", body, hashlib.sha256).hexdigest()
        return client.post(hook, content=body, headers={"X-Hub-Signature-256": sign}).status_code

    assert client.post(hook, content=message("m1", "919123456780")).status_code == 403
    assert post(message("m1", "919123456780")) == 200
    assert post(message("m1", "919123456780")) == 200  # sent again by Meta
    assert post(message("m2", "919000000000")) == 200
    replies = [m for m in sent if "messaging_product" in m]
    assert [m["to"] for m in replies] == ["919123456780", "919000000000"]
    assert ref in replies[0]["text"]["body"] and ref not in replies[1]["text"]["body"]


def test_district_directory_checks_proposals(client: TestClient):
    auth = _auth_header(_login(client, "admin@dharti.local", "TestAdmin#2026"))

    def upload(text):
        return client.post("/api/places/districts/import", headers=auth, files={"file": ("d.csv", text)})

    head = "State Code,State Name (In English),District Code,District Name (In English)\n"
    assert upload(head + "29,Karnataka,x,Bengaluru Rural\n").status_code == 422
    assert upload("a,b\n1,2\n").status_code == 422
    assert client.get("/api/places/districts").json()["districts"] == []
    try:
        loaded = upload(head + "29,Karnataka,999,Bengaluru Rural\n24,Gujarat,998,Bharuch\n")
        assert loaded.status_code == 201 and loaded.json()["projects_matched"] >= 1
        case = _Acquisition(client, "STATE_ACT")
        listed = client.get("/api/projects", headers=auth).json()["projects"]
        assert next(p for p in listed if p["project_id"] == case.project)["district_lgd_code"] == 999
        wrong = {"project_name": "Road", "sector": "HIGHWAY", "statutory_act": "STATE_ACT", "requiring_body": "Agency",
                 "sponsoring_ministry": "Ministry", "state": "Karnataka", "district": "Bangalor", "alignment_length_km": 1,
                 "target_area_ha": 1, "budget_cr": 1}
        assert client.post("/api/proposals/submit", json=wrong, headers=auth).status_code == 422
    finally:
        with SessionLocal() as db:
            db.query(LgdDistrict).delete()
            db.commit()


def test_village_directory_gives_parcels_their_codes(client: TestClient):
    auth = _auth_header(_login(client, "admin@dharti.local", "TestAdmin#2026"))

    def upload(kind, text):
        return client.post(f"/api/places/{kind}/import", headers=auth, files={"file": ("v.csv", text)})

    def codes(case):
        listed = client.get(f"/api/projects/{case.project}/parcels", headers=auth).json()["parcels"]
        return {p["survey_number"]: p["village_lgd_code"] for p in listed}

    # The directory's own files have a title above the headings.
    head = ("Villages of India\n\nDistrict Code,Sub-District Code,Sub-District Name (In English),"
            "Village Code,Village Name (In English)\n")
    rows = "999,1,Devanahalli,501,Kundana\n999,1,Devanahalli,502,Yerthiganahalli\n999,2,Hosakote,503,Kundana\n"
    try:
        assert upload("villages", head + rows).status_code == 422  # districts come first
        assert upload("districts", "state_code,state_name,district_code,district_name\n29,Karnataka,999,Bengaluru Rural\n").status_code == 201
        case = _Acquisition(client, "STATE_ACT")
        records = "survey_number,area_sqm,taluk,village\nV1,10,Devanahalli,kundana\nV2,10,,Kundana\nV3,10,,Yerthiganahalli\nV4,10,Hosakote,Kundna\n"
        _import(client, "ror-csv", records, case.project)
        assert set(codes(case).values()) == {None}
        loaded = upload("villages", head + rows)
        assert loaded.status_code == 201 and loaded.json()["villages"] == 3
        # V2 could be either Kundana, and V4 is misspelt: neither is guessed.
        assert codes(case) == {"V1": 501, "V2": None, "V3": 502, "V4": None}
        job = _import(client, "ror-csv", "survey_number,area_sqm,taluk,village\nV4,10,Hosakote,Kundana\nV5,10,Hosakote,Nowhere\n", case.project)
        assert codes(case)["V4"] == 503 and "Nowhere" in str(job["errors"])
        assert upload("villages", head + rows + "999,2,Hosakote,,Blank\n").status_code == 422
        assert len(client.get("/api/places/villages?district_code=999").json()["villages"]) == 3
    finally:
        with SessionLocal() as db:
            db.query(LgdVillage).delete()
            db.query(LgdDistrict).delete()
            db.commit()


def test_drafts_use_recorded_facts_and_leave_the_rest_blank(client: TestClient):
    case = _Acquisition(client, "RFCTLARR_2013")
    _import(client, "ror-csv", f"survey_number,area_sqm,parcel_code,owners\nD1,1000,{case.project}-D1,Hidden Owner\n", case.project)
    code = f"{case.project}-D1"

    def draft(document, auth=None, **extra):
        r = client.post("/api/drafts", json={"parcel_code": code, "document": document, **extra}, headers=auth or {})
        assert r.status_code == 200, r.text
        return r.json()

    def check(result, label):
        return next(c for c in result["checks"] if c["label"] == label)

    client.cookies.clear()
    before = draft("OBJECTION")
    assert "[number]" in before["text"] and check(before, "Time to object")["ok"] is None
    assert check(draft("ENHANCEMENT"), "Award")["ok"] is False

    with SessionLocal() as db:
        parcel = db.query(Parcel).filter(Parcel.parcel_code == code).one()
        now = datetime.now(timezone.utc)
        db.add(StatutoryNotification(
            project_id=case.project, statutory_act="RFCTLARR_2013", section_code="SEC11_PRELIM", notification_ref=f"N-{case.project}",
            title="Gazette", published_at=now - timedelta(days=20), objection_deadline_at=now + timedelta(days=40)))
        db.add(Award(
            award_ref=f"A-{case.project}", project_id=case.project, parcel_id=parcel.id, statutory_act="RFCTLARR_2013",
            base_land_value_inr=2_000_000, multiplied_land_value_inr=3_000_000, solatium_inr=3_000_000, total_award_inr=6_000_000,
            declared_at=now - timedelta(days=50)))
        db.commit()
    client.cookies.clear()
    now_open = draft("OBJECTION", petitioner="Asha Rao", grounds="My well would be lost.")
    assert f"N-{case.project}" in now_open["text"] and "Asha Rao" in now_open["text"]
    assert "40 day(s) left" in check(now_open, "Time to object")["detail"]
    more = draft("ENHANCEMENT", claim_rate_sqm=2500)
    assert "₹2,000 per sq. m" in more["text"] and "₹2,500 per sq. m" in more["text"] and "60,00,000" in more["text"]
    assert check(more, "Time to apply, if you were present at the award")["ok"] is False  # 42 days have passed
    assert check(more, "Time to apply, otherwise")["ok"] is True
    for document in ("WRIT", "APPORTIONMENT", "RTI"):
        assert "{" not in draft(document)["text"]
    assert now_open["facts"]["owners"] == []  # no sign-in, no names
    assert draft("RTI", case.auth)["facts"]["owners"] == ["Hidden Owner"]
    assert client.post("/api/drafts", json={"parcel_code": "none", "document": "RTI"}).status_code == 404


def test_assistant_answers_about_projects(client: TestClient):
    case = _Acquisition(client, "NH_ACT_1956")
    _import(client, "ror-csv", "survey_number,area_sqm,sanctioned_amount_inr\nQ1,1000,150000\n", case.project)

    def ask(text, auth=None, **extra):
        return client.post("/api/assistant/ask", json={"text": text, **extra}, headers=auth or {}).json()

    client.cookies.clear()
    public = ask(f"What is the status of {case.project}?")
    assert public["project_id"] == case.project and "1,50,000" in public["reply"]
    assert "Needed before" not in public["reply"] and "Delay risk" not in public["reply"]
    assert ask("Which cases are at risk of delay?")["needs_login"] and ask("show alerts")["needs_login"]
    officer = ask("Why is it stuck?", case.auth, project_id=case.project)
    assert "Needed before the next stage" in officer["reply"] and "Delay risk" in officer["reply"]
    assert "Open alerts" in ask("show alerts", case.auth)["reply"]
    meaning = ask("What is solatium?", project_id=case.project)
    assert meaning["general"] and "Section 30(1)" in meaning["reply"]  # not about the project
    assert ask("hello")["found"] is False
    gujarat = _auth_header(_login(client, "cala.bharuch@dharti.local", "TestDemo#2026"))
    assert "Delay risk" not in ask(f"status of {case.project}", gujarat)["reply"]


def test_installed_web_app_files_are_served(client: TestClient):
    start = client.get("/manifest.json").json()["start_url"].lstrip(".")
    assert client.get(start).status_code == 200
    worker = client.get("/service-worker.js")
    assert worker.status_code == 200 and "respondWith" in worker.text


def test_seeded_paid_totals_match_payments(client: TestClient):
    with SessionLocal() as db:
        for parcel in db.query(Parcel).filter(Parcel.disbursed_amount_inr > 0):
            settled = db.query(Payment).filter(Payment.parcel_id == parcel.id, Payment.status == "SETTLED")
            assert sum(p.disbursed_amount_inr for p in settled) == pytest.approx(parcel.disbursed_amount_inr)


def test_production_startup_creates_the_first_admin(tmp_path):
    def start(**extra):
        env = {k: v for k, v in os.environ.items() if not k.startswith("DHARTI_BOOTSTRAP")}
        env.update(ENV_MODE="production", DATABASE_URL="", DHARTI_DB_URL="", **extra)
        return subprocess.run(
            [sys.executable, "-c", code], cwd=ROOT, env=env, capture_output=True, text=True, timeout=60
        )

    # Production refuses to run on a throwaway SQLite file.
    code = "from backend.config import settings; settings.validate()"
    assert "PostgreSQL" in start().stderr

    code = (
        "from backend.db.models import Base, User; from backend.db.session import REQUEST_CONNECTIONS, SessionLocal, engine, init_db\n"
        "from backend.db.seed import ensure_bootstrap_admin\n"
        "init_db(); db = SessionLocal(); ensure_bootstrap_admin(db); ensure_bootstrap_admin(db)\n"
        "print([(u.email, u.role) for u in db.query(User)])"
    )
    url = f"sqlite:///{(tmp_path / 'prod.db').as_posix()}"
    code = f"import os; os.environ['DHARTI_DB_URL'] = {url!r}\n" + code
    assert "DHARTI_BOOTSTRAP_ADMIN_EMAIL" in start().stderr
    ok = start(DHARTI_BOOTSTRAP_ADMIN_EMAIL="first@example.org", DHARTI_BOOTSTRAP_ADMIN_PASSWORD="long-enough-pass")
    assert ok.stdout.strip() == "[('first@example.org', 'ADMIN')]", ok.stderr


@pytest.mark.skipif(engine.dialect.name != "postgresql", reason="needs PostGIS")
def test_postgis_column_follows_the_stored_boundary(client: TestClient):
    with SessionLocal() as db:
        mismatched = db.execute(
            text("SELECT count(*) FROM parcels WHERE geometry_wkt IS NOT NULL AND ST_IsEmpty(geom) IS NOT FALSE")
        ).scalar()
        measured, stored = db.execute(
            text("SELECT ST_Area(geom::geography), polygon_area_sqm FROM parcels WHERE survey_number = 'G-1'")
        ).one()
    assert mismatched == 0
    assert measured == pytest.approx(stored, rel=1e-6)
