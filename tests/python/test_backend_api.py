"""Comprehensive end-to-end test suite for DHARTI v2.0 FastAPI backend.

Covers auth & RBAC, district jurisdiction scoping, SSRF protection, PCI overlap
sweep-line regression, Act-specific workflow state machines (no gate skipping),
RFCTLARR Sec 30(3) award calculation, versioned Document Vault, official-format
bulk importers (RoR CSV, GeoJSON, KML, PFMS CSV), server-side MIS reports
(JSON/CSV/PDF), automated alerts, offline field survey idempotency & conflicts,
persistent SHA-256 audit chain integrity & tamper detection, and honest probes.
"""

from __future__ import annotations

import os
import sys
import tempfile
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Configure isolated temporary SQLite database and vault before importing backend
_TMP_DIR = tempfile.TemporaryDirectory(prefix="dharti_test_")
os.environ["DHARTI_DB_URL"] = f"sqlite:///{Path(_TMP_DIR.name, 'test.db').as_posix()}"
os.environ["VAULT_LOCAL_DIR"] = str(Path(_TMP_DIR.name, "vault"))
os.environ["ENV_MODE"] = "development"
os.environ["ALLOW_DEV_SEED"] = "true"
os.environ["DHARTI_BOOTSTRAP_ADMIN_PASSWORD"] = "TestAdmin#2026"
os.environ["DHARTI_DEMO_PASSWORD"] = "TestDemo#2026"
os.environ["RATE_LIMIT_RPM"] = "10000"
os.environ["AUTH_RATE_LIMIT_RPM"] = "10000"

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.db.models import AuditLogEntry, Parcel, User  # noqa: E402
from backend.db.seed import seed_database  # noqa: E402
from backend.db.session import SessionLocal, engine, init_db  # noqa: E402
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

    r_db = client.post("/api/connectors/test-db", json={"url": "postgresql://u:p@127.0.0.1:5432/postgres"})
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
    verify_ok = client.get("/api/audit/verify").json()
    assert verify_ok["valid"] is True and verify_ok["checked_count"] >= 5

    # Tamper detection test
    db = SessionLocal()
    ev = db.query(AuditLogEntry).order_by(AuditLogEntry.sequence_no.asc()).first()
    orig_action = ev.action
    ev.action = "TAMPERED_RECORD"
    db.commit()
    try:
        verify_bad = client.get("/api/audit/verify").json()
        assert verify_bad["valid"] is False
    finally:
        ev.action = orig_action
        db.commit()
        db.close()
