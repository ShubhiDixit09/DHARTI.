"""DHARTI v2.0 Production FastAPI Backend (SIH 2026 Problem Statement ID: 26016).

Replaces the legacy Python SimpleHTTPRequestHandler demo server with:
- Persistent SQLAlchemy 2.x database (PostgreSQL+PostGIS in production, SQLite locally)
- Salted scrypt auth + DB-backed sessions + jurisdiction-scoped RBAC
- Act-specific workflow state machines (RFCTLARR 2013, NH Act 1956, Railways Act 1989)
- Content-addressed versioned Document Vault (SHA-256 verified, traversal-proof)
- Real bulk importers (RoR CSV, GeoJSON, KML, PFMS CSV) with Shapely validation
- Automated statutory deadline alerts & retryable notification queue
- Server-generated MIS reports (JSON, CSV, PDF) computed live from the database
- Persistent append-only RFC 6234 SHA-256 hash-chained audit ledger
- Native C++17 compute engine bridge (PCI sweep-line, award math, contradictions, SIA)
- Strict CORS allowlist, security headers, rate limiting, and SSRF-safe outbound probes
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import sys
import time
import uuid
from collections import defaultdict
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional
from urllib.parse import quote

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, Response, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import or_
from sqlalchemy.orm import Session

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from scripts.cxx_engine import cxx_bridge  # noqa: E402

from backend.alerts import (
    dispatch_pending_notifications,
    enqueue_notification,
    run_scheduled_alerts,
    scan_statutory_alerts,
)
from backend.audit import append_audit_event, verify_audit_chain
from backend.config import settings
from backend.connectors import list_adapters, probe_external_url, test_configured_database
from backend.db.models import (
    Alert,
    AuditLogEntry,
    Document,
    DocumentVersion,
    FieldSurvey,
    Household,
    IngestionJob,
    NotificationQueue,
    Parcel,
    ParcelOwner,
    Project,
    Proposal,
    RnREntitlement,
    User,
)
from backend.db.seed import ensure_bootstrap_admin, seed_database
from backend.db.session import SessionLocal, get_db, init_db
from backend.imports import import_geojson, import_kml, import_pfms_csv, import_ror_csv
from backend.assistant import router as assistant_router
from backend.drafting import router as drafting_router
from backend.places_api import find_district, router as places_router
from backend.grievance_api import router as grievance_router
from backend.lifecycle import as_utc
from backend.lifecycle_api import authorized_project, router as lifecycle_router
from backend.reports import compute_mis_summary, render_mis_csv, render_mis_pdf
from backend.security import (
    PERSONAL_DATA_ROLES,
    check_jurisdiction,
    client_ip,
    create_session,
    enforce_jurisdiction,
    get_current_user,
    get_optional_user,
    hash_password,
    mask_identifier,
    jurisdiction_clause,
    rate_limiter,
    require_roles,
    revoke_session,
    verify_password,
)
from backend.vault import VaultUnavailableError, retrieve_document_bytes, store_document_version
from backend.workflow import (
    WORKFLOW_DEFINITIONS,
    compute_docket_sha256,
    generate_docket_id,
    get_stages,
    normalize_act,
    transition_proposal,
)

# CERT-In compatible structured JSON logger
logging.basicConfig(level=logging.INFO, format="%(message)s")
audit_logger = logging.getLogger("dharti.http")


async def alert_loop(minutes: int) -> None:
    while True:
        try:
            await asyncio.to_thread(run_scheduled_alerts)
        except Exception as exc:  # one bad round must not stop the next one
            audit_logger.warning(json.dumps({"event": "ALERT_SCAN_FAILED", "detail": type(exc).__name__}))
        await asyncio.sleep(minutes * 60)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings.validate()
    init_db()
    with SessionLocal() as db:
        ensure_bootstrap_admin(db)
    if settings.vault_problem:
        audit_logger.warning(json.dumps({"event": "VAULT_NOT_READY", "detail": settings.vault_problem}))
    if settings.allow_dev_seed and not settings.is_production:
        db = SessionLocal()
        try:
            seed_database(db)
            scan_statutory_alerts(db)
        finally:
            db.close()
    scanner = asyncio.create_task(alert_loop(settings.alert_scan_minutes)) if settings.alert_scan_minutes > 0 else None
    yield
    if scanner:
        scanner.cancel()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
)


@app.exception_handler(VaultUnavailableError)
async def vault_unavailable_handler(request: Request, exc: VaultUnavailableError):
    return JSONResponse(status_code=503, content={"detail": str(exc)})


# Strict CORS allowlist (never defaults to '*')
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.frontend_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-API-Key", "api-key"],
)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    t0 = time.perf_counter()
    ip = client_ip(request) or "unknown"
    path = request.url.path

    # Sliding-window rate limit (exempt health check)
    if path.startswith("/api/") and path != "/api/health":
        limit = settings.auth_rate_limit_rpm if path.startswith("/api/auth/") else settings.rate_limit_rpm
        if not rate_limiter.allow(f"{ip}:{path.startswith('/api/auth/')}", limit=limit):
            return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Retry later."})

    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    # OWASP / GIGW Security Headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(self), geolocation=(self)"
    if path.startswith(("/js/", "/css/")) or path == "/":
        response.headers["Cache-Control"] = "no-cache"
    if settings.is_deployed:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    if path.startswith("/api/"):
        audit_logger.info(
            json.dumps(
                {
                    "ts_utc": datetime.now(timezone.utc).isoformat(),
                    "event": "HTTP_REQUEST",
                    "method": request.method,
                    "path": path,
                    "status": response.status_code,
                    "latency_ms": elapsed_ms,
                    "client_ip": ip,
                }
            )
        )
    return response


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------

class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterUserRequest(BaseModel):
    email: str
    full_name: str
    password: str = Field(min_length=8)
    role: str
    designation: str = "Officer"
    jurisdiction_level: str = "DISTRICT"
    jurisdiction_state: Optional[str] = None
    jurisdiction_district: Optional[str] = None
    jurisdiction_project_id: Optional[str] = None
    organization: str = "DoLR"


class ProposalSubmitRequest(BaseModel):
    project_name: str = Field(min_length=3, max_length=255)
    sector: str = "HIGHWAY"
    statutory_act: str = "RFCTLARR_2013"
    requiring_body: str
    sponsoring_ministry: str
    corridor_code: str = ""
    highway_no: Optional[str] = None
    state: str
    district: Optional[str] = None
    districts: Optional[str] = None
    alignment_length_km: float = Field(gt=0)
    target_area_ha: float = Field(gt=0)
    budget_cr: float = Field(gt=0)
    purpose: str = ""
    project_id: Optional[str] = None


class ProposalTransitionRequest(BaseModel):
    action: str = "APPROVE"  # APPROVE | SEND_BACK | REJECT
    remarks: str = ""
    target_gate: Optional[int] = None


class LegacyScrutinyRequest(BaseModel):
    docket_id: str
    gate: int = Field(ge=1, le=5)
    action: str = "APPROVE"
    remarks: str = "Reviewed via statutory scrutiny console."
    officer_name: Optional[str] = None


class FieldSurveySyncItem(BaseModel):
    client_uuid: str = Field(min_length=8, max_length=64)
    project_id: str
    parcel_id: Optional[int] = None
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    gps_accuracy_m: float = Field(default=5.0, ge=0)
    measured_area_sqm: Optional[float] = Field(default=None, ge=0)
    possession_observed: str = "ENCUMBERED"
    remarks: str = ""
    captured_at: str
    base_updated_at: Optional[str] = None
    photo_document_id: Optional[int] = None


class FieldSurveyDecision(BaseModel):
    decision: Literal["ACCEPTED", "REJECTED"]
    reason: str = Field(min_length=3, max_length=1000)


class NotificationEnqueueRequest(BaseModel):
    channel: str
    recipient: str
    subject: str
    body: str


class ConnectorDbTestRequest(BaseModel):
    url: Optional[str] = None


class ConnectorServiceTestRequest(BaseModel):
    service: str = "CUSTOM_API"
    url: Optional[str] = None


# ---------------------------------------------------------------------------
# Serialization Helpers
# ---------------------------------------------------------------------------

def _in_project_jurisdiction(user: User):
    return jurisdiction_clause(user, state=Project.state, district=Project.district, project_id=Project.project_id)


def _by_key(rows, key: str) -> Dict[int, list]:
    """Groups child rows by their parent's id, so a list needs one query and not one per parent."""
    grouped: Dict[int, list] = defaultdict(list)
    for row in rows:
        grouped[getattr(row, key)].append(row)
    return grouped


def _serialize_project(db: Session, p: Project) -> Dict[str, Any]:
    parcels = (
        db.query(Parcel.id, Parcel.chainage_start_km, Parcel.chainage_end_km, Parcel.state_status, Parcel.has_court_stay)
        .filter(Parcel.project_id == p.project_id)
        .all()
    )
    intervals = [
        (pa.id, pa.chainage_start_km, pa.chainage_end_km, 1 if pa.state_status in ("ConstructionReady", "PossessionHandedOver") else 0)
        for pa in parcels
        if pa.chainage_start_km is not None and pa.chainage_end_km is not None
    ]
    pci_res = cxx_bridge.compute_pci(p.alignment_length_km, intervals) if (intervals and p.alignment_length_km > 0) else {"pci_percent": 0.0, "max_continuous_frontage_km": 0.0}
    stays = sum(1 for pa in parcels if pa.has_court_stay)
    return {
        "id": p.project_id,
        "project_id": p.project_id,
        "name": p.project_name,
        "project_name": p.project_name,
        "sector": p.sector,
        "highway_no": p.corridor_code,
        "corridor_code": p.corridor_code,
        "requiring_body": p.requiring_body,
        "sponsoring_ministry": p.sponsoring_ministry,
        "statutory_act": p.statutory_act,
        "state": p.state,
        "district": p.district,
        "taluk": p.taluk,
        "state_lgd_code": p.state_lgd_code,
        "district_lgd_code": p.district_lgd_code,
        "alignment_length_km": p.alignment_length_km,
        "target_area_ha": p.target_area_ha,
        "notified_area_ha": p.notified_area_ha,
        "acquired_area_ha": p.acquired_area_ha,
        "budget_cr": p.budget_cr,
        "center_lat": p.center_lat,
        "center_lon": p.center_lon,
        "parcels_count": len(parcels),
        "court_stay_count": stays,
        "pci_percent": pci_res.get("pci_percent", 0.0),
        "max_continuous_frontage_km": pci_res.get("max_continuous_frontage_km", 0.0),
        "data_origin": p.data_origin,
        "is_synthetic": p.is_synthetic,
    }


def _serialize_proposal(prop: Proposal) -> Dict[str, Any]:
    stages = get_stages(prop.statutory_act)
    # Build 5-gate compatibility summary matching proposal_gateway.js
    gate_titles = {
        1: "Requisition Scrutiny & Parivesh Eco-Check",
        2: "SIA & Preliminary Notification",
        3: "Objections, JMS & Cadastral Concordance",
        4: "Declaration, Award & R&R",
        5: "Compensation Deposit & Field Possession",
    }
    gates: Dict[str, Dict[str, Any]] = {}
    for g_num in range(1, 6):
        if prop.status == "CLOSED" or g_num < prop.current_gate:
            g_status = "APPROVED"
        elif g_num == prop.current_gate:
            g_status = "REJECTED" if prop.status == "REJECTED" else "IN_PROGRESS"
        else:
            g_status = "PENDING"
        gates[f"gate_{g_num}"] = {
            "name": gate_titles[g_num],
            "status": g_status,
            "officer": "Assigned Jurisdiction Officer",
            "timestamp": prop.updated_at.date().isoformat() if (g_status != "PENDING" and prop.updated_at) else None,
        }
    return {
        "docket_id": prop.docket_id,
        "project_id": prop.project_id,
        "project_name": prop.project_name,
        "sector": prop.sector,
        "statutory_act": prop.statutory_act,
        "requiring_body": prop.requiring_body,
        "sponsoring_ministry": prop.sponsoring_ministry,
        "highway_no": prop.corridor_code,
        "corridor_code": prop.corridor_code,
        "state": prop.state,
        "district": prop.district,
        "districts": prop.district,
        "alignment_length_km": prop.alignment_length_km,
        "target_area_ha": prop.target_area_ha,
        "budget_cr": prop.budget_cr,
        "purpose": prop.purpose,
        "current_stage": prop.current_stage,
        "current_gate": prop.current_gate,
        "status": prop.status,
        "gates": gates,
        "stage_deadline_at": prop.stage_deadline_at.isoformat() if prop.stage_deadline_at else None,
        "sha256": prop.docket_sha256,
        "is_synthetic": prop.is_synthetic,
        "submitted_date": prop.created_at.date().isoformat() if prop.created_at else None,
        "available_stages": [
            {"code": s.code, "label": s.label, "gate": s.gate_number, "statutory_ref": s.statutory_ref}
            for s in stages
        ],
    }


# ---------------------------------------------------------------------------
# Health, System & C++ Engine Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    db_ok = True
    try:
        db.execute(__import__("sqlalchemy").text("SELECT 1"))
    except Exception:
        db_ok = False
    return {
        "status": "UP" if db_ok else "DEGRADED",
        "service": settings.app_name,
        "version": settings.app_version,
        "env_mode": settings.env_mode,
        "data_residency_region": settings.data_residency_region,
        "database_connected": db_ok,
        "database_dialect": db.bind.dialect.name if db.bind else "unknown",
        "document_storage_ready": not settings.vault_problem,
        "cxx_native_active": cxx_bridge.loaded,
        "cxx_library_path": cxx_bridge.library_path,
        "timestamp": time.time(),
    }


@app.get("/api/system/info")
def system_info():
    return {
        "app_name": settings.app_name,
        "version": settings.app_version,
        "statutory_acts_supported": list(WORKFLOW_DEFINITIONS.keys()),
        "sectors_supported": ["HIGHWAY", "RAILWAY", "IRRIGATION", "INDUSTRIAL_CORRIDOR", "RENEWABLE_ENERGY", "URBAN", "STRATEGIC"],
        "vault_backend": settings.vault_backend,
        "data_residency_region": settings.data_residency_region,
        "evidence_disclaimer": "Application-level RFC 6234 SHA-256 content hashing is active. Legal admissibility in Indian courts requires eSign/DSC and Section 63 BSA certification in production.",
        "integrations_disclaimer": "Government portals (Bhoomi Rashi, PFMS, eCourts, state RoR, Bhu-Naksha) do not publish open student APIs. Adapters report explicit SANDBOX/BULK_IMPORT mode.",
        "analytics_disclaimer": "Corridor risk scoring is deterministic rules-based (not trained ML prediction).",
        "bots_disclaimer": "WhatsApp interface is a web simulator without WhatsApp Business API; NyayaBot provides template drafting aid requiring DLSA/counsel review; NICCI uses keyword matching with Web Speech API.",
    }


@app.get("/api/cxx/status")
def cxx_status():
    return {
        "cxx_native_loaded": cxx_bridge.loaded,
        "cxx_library_path": cxx_bridge.library_path,
        "cxx_cli_path": cxx_bridge.cli_path,
        "pci_algorithm": "Exact sweep-line overlap check (ready > 0 and blocked == 0)",
        "audit_hash_algorithm": "RFC 6234 SHA-256 (64 hex chars)",
    }


@app.get("/api/cxx/benchmark")
def cxx_benchmark(n: int = Query(default=1000, ge=10, le=50000)):
    return cxx_bridge.run_benchmark(n)


# ---------------------------------------------------------------------------
# Authentication & Jurisdiction-Scoped RBAC
# ---------------------------------------------------------------------------

@app.post("/api/auth/login")
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.strip().lower(), User.is_active.is_(True)).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    ip = client_ip(request)
    token = create_session(db, user, ip_address=ip, user_agent=request.headers.get("User-Agent"))
    append_audit_event(
        db,
        actor_user_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
        action="USER_LOGIN",
        entity_type="USER",
        entity_id=str(user.id),
        ip_address=ip,
    )
    db.commit()
    response.set_cookie(
        "dharti_session",
        token,
        httponly=True,
        samesite="lax",
        secure=settings.is_deployed,
        max_age=settings.session_ttl_hours * 3600,
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in_hours": settings.session_ttl_hours,
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "jurisdiction_level": user.jurisdiction_level,
            "jurisdiction_state": user.jurisdiction_state,
            "jurisdiction_district": user.jurisdiction_district,
            "organization": user.organization,
        },
    }


@app.post("/api/auth/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    auth = request.headers.get("Authorization", "")
    raw = auth[7:].strip() if auth.lower().startswith("bearer ") else request.cookies.get("dharti_session", "")
    if raw:
        revoke_session(db, raw)
    response.delete_cookie("dharti_session")
    return {"success": True}


@app.get("/api/auth/me")
def me(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "designation": user.designation,
        "role": user.role,
        "jurisdiction_level": user.jurisdiction_level,
        "jurisdiction_state": user.jurisdiction_state,
        "jurisdiction_district": user.jurisdiction_district,
        "organization": user.organization,
    }


@app.post("/api/auth/register", status_code=201)
def register_user(
    payload: RegisterUserRequest,
    request: Request,
    admin: User = Depends(require_roles(("ADMIN",))),
    db: Session = Depends(get_db),
):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered.")
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        designation=payload.designation.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role.strip().upper(),
        jurisdiction_level=payload.jurisdiction_level.strip().upper(),
        jurisdiction_state=payload.jurisdiction_state,
        jurisdiction_district=payload.jurisdiction_district,
        jurisdiction_project_id=payload.jurisdiction_project_id,
        organization=payload.organization,
    )
    db.add(user)
    db.flush()
    append_audit_event(
        db,
        actor_user_id=admin.id,
        actor_email=admin.email,
        actor_role=admin.role,
        action="USER_CREATED",
        entity_type="USER",
        entity_id=str(user.id),
        ip_address=client_ip(request),
        details={"email": email, "role": user.role, "jurisdiction_level": user.jurisdiction_level},
    )
    db.commit()
    return {"id": user.id, "email": user.email, "role": user.role}


app.include_router(lifecycle_router)
app.include_router(grievance_router)
app.include_router(assistant_router)
app.include_router(places_router)
app.include_router(drafting_router)


# ---------------------------------------------------------------------------
# Projects, Parcels, Co-Owners & Households (DB-Backed)
# ---------------------------------------------------------------------------

@app.get("/api/projects")
def list_projects(
    state: Optional[str] = None,
    sector: Optional[str] = None,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = db.query(Project)
    if state:
        q = q.filter(Project.state == state)
    if sector:
        q = q.filter(Project.sector == sector.upper())
    items = q.order_by(Project.project_id.asc()).all()
    if user:
        items = [p for p in items if check_jurisdiction(user, state=p.state, district=p.district, project_id=p.project_id)]
    serialized = [_serialize_project(db, p) for p in items]
    return {"projects": serialized, "count": len(serialized), "source": "LIVE_DATABASE"}


@app.get("/api/projects/{project_id}/parcels")
def get_project_parcels(
    project_id: str,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    proj = db.query(Project).filter(Project.project_id == project_id).first()
    if not proj:
        raise HTTPException(status_code=404, detail="Project not found.")
    if user:
        enforce_jurisdiction(user, state=proj.state, district=proj.district, project_id=proj.project_id)
    parcels = db.query(Parcel).filter(Parcel.project_id == project_id).order_by(Parcel.chainage_start_km.asc()).all()
    # Landowner details are personal data: shown to responsible officials only.
    show_owners = bool(user and user.role in PERSONAL_DATA_ROLES)
    owners_of = _by_key(
        db.query(ParcelOwner).join(Parcel, Parcel.id == ParcelOwner.parcel_id).filter(Parcel.project_id == project_id),
        "parcel_id",
    )
    out = []
    for pa in parcels:
        owners = owners_of.get(pa.id, [])
        out.append(
            {
                "id": pa.id,
                "parcel_code": pa.parcel_code,
                "ulpin": pa.ulpin,
                "survey_number": pa.survey_number,
                "sub_division": pa.sub_division,
                "village": pa.village,
                "village_lgd_code": pa.village_lgd_code,
                "taluk": pa.taluk,
                "district": pa.district,
                "chainage_start_km": pa.chainage_start_km,
                "chainage_end_km": pa.chainage_end_km,
                "carriageway_side": pa.carriageway_side,
                "polygon_area_sqm": pa.polygon_area_sqm,
                "ror_area_sqm": pa.ror_area_sqm,
                "geometry_wkt": pa.geometry_wkt,
                "geometry_valid": pa.geometry_valid,
                "state_status": pa.state_status,
                "has_court_stay": pa.has_court_stay,
                "stay_case_ref": pa.stay_case_ref,
                "sanctioned_amount_inr": pa.sanctioned_amount_inr,
                "disbursed_amount_inr": pa.disbursed_amount_inr,
                "possession_status": pa.possession_status,
                "data_origin": pa.data_origin,
                "is_synthetic": pa.is_synthetic,
                "updated_at": as_utc(pa.updated_at).isoformat(),
                "owner_count": len(owners),
                "owners": [
                    {
                        "owner_name": o.owner_name,
                        "share_percent": o.share_percent,
                        "tenure_type": o.tenure_type,
                        "id_ref_masked": o.id_ref_masked,
                        "bank_account_masked": o.bank_account_masked,
                        "disputed": o.disputed,
                    }
                    for o in (owners if show_owners else [])
                ],
            }
        )
    # Sent as is: FastAPI's own conversion takes longer than the query on a large project.
    return JSONResponse({"project_id": project_id, "parcels": out, "count": len(out)})


@app.get("/api/parcels")
def list_parcels(corridor: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(Parcel)
    if corridor:
        q = q.filter(Parcel.project_id == corridor)
    parcels = q.order_by(Parcel.project_id.asc(), Parcel.chainage_start_km.asc()).all()
    return {
        "source": "LIVE_DATABASE",
        "count": len(parcels),
        "parcels": [
            {
                "id": pa.id,
                "project_id": pa.project_id,
                "parcel_code": pa.parcel_code,
                "ulpin": pa.ulpin,
                "survey_number": pa.survey_number,
                "chainage_start_km": pa.chainage_start_km,
                "chainage_end_km": pa.chainage_end_km,
                "carriageway_side": pa.carriageway_side,
                "polygon_area_sqm": pa.polygon_area_sqm,
                "ror_area_sqm": pa.ror_area_sqm,
                "state_status": pa.state_status,
                "has_court_stay": pa.has_court_stay,
                "sanctioned_amount_inr": pa.sanctioned_amount_inr,
                "disbursed_amount_inr": pa.disbursed_amount_inr,
                "data_origin": pa.data_origin,
                "is_synthetic": pa.is_synthetic,
            }
            for pa in parcels
        ],
    }


@app.get("/api/households")
def list_households(
    project_id: Optional[str] = None,
    user: User = Depends(require_roles(PERSONAL_DATA_ROLES)),
    db: Session = Depends(get_db),
):
    q = (
        db.query(Household)
        .join(Project, Project.project_id == Household.project_id)
        .filter(_in_project_jurisdiction(user))
    )
    if project_id:
        q = q.filter(Household.project_id == project_id)
    hhs = q.all()
    entitlements_of = _by_key(
        db.query(RnREntitlement).filter(RnREntitlement.household_id.in_(q.with_entities(Household.id))), "household_id"
    )
    out = []
    for h in hhs:
        ents = entitlements_of.get(h.id, [])
        out.append(
            {
                "household_code": h.household_code,
                "project_id": h.project_id,
                "head_name": h.head_name,
                "category": h.category,
                "family_member_count": h.family_member_count,
                "is_displaced": h.is_displaced,
                "is_vulnerable": h.is_vulnerable,
                "has_award_mapping": h.has_award_mapping,
                "has_rnr_mapping": h.has_rnr_mapping,
                "is_synthetic": h.is_synthetic,
                "entitlements": [
                    {
                        "entitlement_type": e.entitlement_type,
                        "amount_inr": e.amount_inr,
                        "status": e.status,
                        "utr_masked": e.utr_masked,
                    }
                    for e in ents
                ],
            }
        )
    return {"households": out, "count": len(out)}


# ---------------------------------------------------------------------------
# Proposals & Act-Specific Statutory Workflow Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/proposals")
def list_proposals(
    state: Optional[str] = None,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = db.query(Proposal).order_by(Proposal.created_at.desc())
    if state:
        q = q.filter(Proposal.state == state)
    items = q.all()
    if user:
        items = [p for p in items if check_jurisdiction(user, state=p.state, district=p.district, project_id=p.project_id)]
    return {"proposals": [_serialize_proposal(p) for p in items], "count": len(items)}


@app.post("/api/proposals/submit", status_code=201)
def submit_proposal(
    payload: ProposalSubmitRequest,
    request: Request,
    user: User = Depends(require_roles(("REQUIRING_BODY", "MINISTRY_DOLR", "DISTRICT_COLLECTOR", "ADMIN"))),
    db: Session = Depends(get_db),
):
    enforce_jurisdiction(
        user, state=payload.state, district=payload.district or payload.districts, project_id=payload.project_id
    )
    if payload.project_id:
        linked = authorized_project(db, user, payload.project_id)
        if linked.state != payload.state.strip():
            raise HTTPException(status_code=422, detail="The proposal and its linked project are in different states.")
    act = normalize_act(payload.statutory_act)
    stages = get_stages(act)
    first_stage = stages[0]
    docket_id = generate_docket_id(payload.sector)
    now = datetime.now(timezone.utc)
    resolved_district = (payload.district or payload.districts or "").strip()
    if not resolved_district:
        raise HTTPException(status_code=422, detail="district is required.")
    find_district(db, payload.state, resolved_district)
    resolved_corridor = (payload.corridor_code or payload.highway_no or "").strip()
    prop = Proposal(
        docket_id=docket_id,
        project_id=payload.project_id,
        project_name=payload.project_name.strip(),
        sector=payload.sector.strip().upper(),
        statutory_act=act,
        requiring_body=payload.requiring_body.strip(),
        sponsoring_ministry=payload.sponsoring_ministry.strip(),
        corridor_code=resolved_corridor,
        state=payload.state.strip(),
        district=resolved_district,
        alignment_length_km=payload.alignment_length_km,
        target_area_ha=payload.target_area_ha,
        budget_cr=payload.budget_cr,
        purpose=payload.purpose.strip(),
        current_stage=first_stage.code,
        current_gate=first_stage.gate_number,
        status="IN_PROGRESS",
        stage_deadline_at=now + timedelta(days=first_stage.deadline_days or 15),
        created_by_user_id=user.id,
        docket_sha256="",
        is_synthetic=False,
    )
    prop.docket_sha256 = compute_docket_sha256(prop)
    db.add(prop)
    db.flush()

    append_audit_event(
        db,
        actor_user_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
        action="PROPOSAL_SUBMITTED",
        entity_type="PROPOSAL",
        entity_id=prop.docket_id,
        ip_address=client_ip(request),
        details={"sector": prop.sector, "statutory_act": prop.statutory_act, "sha256": prop.docket_sha256},
    )
    db.commit()
    db.refresh(prop)
    return {"success": True, "docket_id": prop.docket_id, "sha256": prop.docket_sha256, "proposal": _serialize_proposal(prop)}


@app.post("/api/proposals/{docket_id}/transition")
def transition_proposal_endpoint(
    docket_id: str,
    payload: ProposalTransitionRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Row lock: two officers must not act on the same stage at once.
    prop = db.query(Proposal).filter(Proposal.docket_id == docket_id).with_for_update().first()
    if not prop:
        raise HTTPException(status_code=404, detail=f"Docket '{docket_id}' not found.")
    enforce_jurisdiction(user, state=prop.state, district=prop.district, project_id=prop.project_id)
    try:
        updated = transition_proposal(
            db,
            prop,
            action=payload.action,
            actor=user,
            remarks=payload.remarks,
            target_gate=payload.target_gate,
            ip_address=client_ip(request),
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    return {"success": True, "proposal": _serialize_proposal(updated)}


@app.get("/api/proposals/{docket_id}/history")
def get_proposal_history(
    docket_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    prop = db.query(Proposal).filter(Proposal.docket_id == docket_id).first()
    if not prop:
        raise HTTPException(status_code=404, detail="Docket not found.")
    enforce_jurisdiction(user, state=prop.state, district=prop.district, project_id=prop.project_id)
    return {
        "docket_id": docket_id,
        "history": [
            {
                "from_stage": h.from_stage,
                "to_stage": h.to_stage,
                "action": h.action,
                "actor_name": h.actor_name,
                "actor_role": h.actor_role,
                "remarks": h.remarks,
                "event_sha256": h.event_sha256,
                "created_at": h.created_at.isoformat(),
            }
            for h in prop.history
        ],
    }


@app.post("/api/proposals/scrutiny")
def legacy_scrutiny_endpoint(
    payload: LegacyScrutinyRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Hardened backward-compatible scrutiny route (auth + DB + no gate skipping)."""
    prop = db.query(Proposal).filter(Proposal.docket_id == payload.docket_id).with_for_update().first()
    if not prop:
        raise HTTPException(status_code=404, detail=f"Docket '{payload.docket_id}' not found.")
    enforce_jurisdiction(user, state=prop.state, district=prop.district, project_id=prop.project_id)
    try:
        updated = transition_proposal(
            db,
            prop,
            action=payload.action,
            actor=user,
            remarks=payload.remarks,
            target_gate=payload.gate,
            ip_address=client_ip(request),
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    return {"success": True, "proposal": _serialize_proposal(updated)}


# ---------------------------------------------------------------------------
# Versioned Document Vault
# ---------------------------------------------------------------------------

DOCUMENT_UPLOAD_ROLES = (
    "MINISTRY_DOLR", "STATE_REVENUE", "DISTRICT_COLLECTOR", "CALA",
    "REQUIRING_BODY", "REHAB_OFFICER", "FIELD_SURVEYOR",
)


async def _read_upload(file: UploadFile) -> bytes:
    limit = settings.vault_max_upload_bytes
    content = await file.read(limit + 1)
    if len(content) > limit:
        raise HTTPException(status_code=413, detail=f"File exceeds the {limit // (1024 * 1024)} MiB upload limit.")
    return content


def _get_authorized_document(db: Session, user: User, doc_uid: str) -> Document:
    doc = db.query(Document).filter(Document.doc_uid == doc_uid).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    if doc.created_by_user_id != user.id:
        enforce_jurisdiction(user, state=doc.state, district=doc.district, project_id=doc.project_id)
    return doc


def _require_parcel_in_project(db: Session, parcel_id: int, project_id: Optional[str]) -> Parcel:
    parcel = db.query(Parcel).filter(Parcel.id == parcel_id, Parcel.project_id == project_id).first()
    if not parcel:
        raise HTTPException(status_code=422, detail="parcel_id does not belong to the given project.")
    return parcel


@app.post("/api/documents/upload", status_code=201)
async def upload_document(
    request: Request,
    file: UploadFile = File(...),
    title: str = Form(""),
    doc_type: str = Form("OTHER"),
    project_id: Optional[str] = Form(None),
    parcel_id: Optional[int] = Form(None),
    existing_doc_uid: Optional[str] = Form(None),
    change_note: str = Form("Initial upload"),
    user: User = Depends(require_roles(DOCUMENT_UPLOAD_ROLES)),
    db: Session = Depends(get_db),
):
    content = await _read_upload(file)
    # A document without a project belongs to the uploader's own jurisdiction.
    state, district = user.jurisdiction_state, user.jurisdiction_district
    if existing_doc_uid:
        _get_authorized_document(db, user, existing_doc_uid)
    elif project_id:
        proj = authorized_project(db, user, project_id)
        state, district = proj.state, proj.district
    if parcel_id is not None and not existing_doc_uid:
        _require_parcel_in_project(db, parcel_id, project_id)
    try:
        doc, ver = store_document_version(
            db,
            filename=file.filename or "document.bin",
            content=content,
            title=title or (file.filename or "document"),
            doc_type=doc_type,
            actor=user,
            project_id=project_id,
            parcel_id=parcel_id,
            state=state,
            district=district,
            existing_doc_uid=existing_doc_uid,
            change_note=change_note,
            ip_address=client_ip(request),
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {
        "doc_uid": doc.doc_uid,
        "version_number": ver.version_number,
        "sha256": ver.sha256,
        "file_size_bytes": ver.file_size_bytes,
        "storage_backend": ver.storage_backend,
        "filename": ver.filename,
    }


@app.get("/api/documents")
def list_documents(project_id: Optional[str] = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = (
        db.query(Document)
        .filter(
            or_(
                Document.created_by_user_id == user.id,
                jurisdiction_clause(
                    user, state=Document.state, district=Document.district, project_id=Document.project_id
                ),
            )
        )
        .order_by(Document.created_at.desc())
    )
    if project_id:
        q = q.filter(Document.project_id == project_id)
    docs = q.all()
    return {
        "documents": [
            {
                "doc_uid": d.doc_uid,
                "title": d.title,
                "doc_type": d.doc_type,
                "project_id": d.project_id,
                "current_version": d.current_version,
                "created_at": d.created_at.isoformat(),
            }
            for d in docs
        ]
    }


@app.get("/api/documents/{doc_uid}/versions")
def list_document_versions(doc_uid: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    doc = _get_authorized_document(db, user, doc_uid)
    return {
        "doc_uid": doc.doc_uid,
        "versions": [
            {
                "version_number": v.version_number,
                "filename": v.filename,
                "mime_type": v.mime_type,
                "file_size_bytes": v.file_size_bytes,
                "sha256": v.sha256,
                "storage_backend": v.storage_backend,
                "uploaded_by_name": v.uploaded_by_name,
                "change_note": v.change_note,
                "created_at": v.created_at.isoformat(),
            }
            for v in doc.versions
        ],
    }


@app.get("/api/documents/{doc_uid}/download")
def download_document(
    doc_uid: str,
    version: Optional[int] = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = _get_authorized_document(db, user, doc_uid)
    target_ver = version or doc.current_version
    ver = db.query(DocumentVersion).filter(DocumentVersion.document_id == doc.id, DocumentVersion.version_number == target_ver).first()
    if not ver:
        raise HTTPException(status_code=404, detail="Document version not found.")
    data = retrieve_document_bytes(ver)
    return Response(
        content=data,
        media_type=ver.mime_type,
        headers={
            "Content-Disposition": f"attachment; filename*=UTF-8''{quote(ver.filename)}",
            "X-DHARTI-SHA256": ver.sha256,
        },
    )


# ---------------------------------------------------------------------------
# Bulk Official-Format Importers (RoR CSV, GeoJSON, KML, PFMS CSV)
# ---------------------------------------------------------------------------

def _serialize_job(job: IngestionJob) -> Dict[str, Any]:
    return {
        "job_uid": job.job_uid,
        "source_format": job.source_format,
        "filename": job.filename,
        "file_sha256": job.file_sha256,
        "project_id": job.project_id,
        "records_total": job.records_total,
        "records_accepted": job.records_accepted,
        "records_quarantined": job.records_quarantined,
        "records_rejected": job.records_rejected,
        "errors": json.loads(job.errors_json or "[]"),
        "status": job.status,
        "submitted_by": job.submitted_by,
        "created_at": job.created_at.isoformat(),
    }


@app.post("/api/imports/ror-csv", status_code=201)
async def upload_ror_csv(
    request: Request,
    project_id: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(require_roles(("STATE_REVENUE", "DISTRICT_COLLECTOR", "CALA", "MINISTRY_DOLR", "ADMIN"))),
    db: Session = Depends(get_db),
):
    proj = authorized_project(db, user, project_id)
    job = import_ror_csv(db, project=proj, filename=file.filename or "ror.csv", raw_bytes=await _read_upload(file), actor=user, ip_address=client_ip(request))
    return _serialize_job(job)


@app.post("/api/imports/geojson", status_code=201)
async def upload_geojson(
    request: Request,
    project_id: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(require_roles(("STATE_REVENUE", "DISTRICT_COLLECTOR", "CALA", "FIELD_SURVEYOR", "MINISTRY_DOLR", "ADMIN"))),
    db: Session = Depends(get_db),
):
    proj = authorized_project(db, user, project_id)
    job = import_geojson(db, project=proj, filename=file.filename or "parcels.geojson", raw_bytes=await _read_upload(file), actor=user, ip_address=client_ip(request))
    return _serialize_job(job)


@app.post("/api/imports/kml", status_code=201)
async def upload_kml(
    request: Request,
    project_id: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(require_roles(("STATE_REVENUE", "DISTRICT_COLLECTOR", "CALA", "FIELD_SURVEYOR", "MINISTRY_DOLR", "ADMIN"))),
    db: Session = Depends(get_db),
):
    proj = authorized_project(db, user, project_id)
    job = import_kml(db, project=proj, filename=file.filename or "alignment.kml", raw_bytes=await _read_upload(file), actor=user, ip_address=client_ip(request))
    return _serialize_job(job)


@app.post("/api/imports/pfms-csv", status_code=201)
async def upload_pfms_csv(
    request: Request,
    project_id: str = Form(...),
    file: UploadFile = File(...),
    user: User = Depends(require_roles(("CALA", "DISTRICT_COLLECTOR", "MINISTRY_DOLR", "ADMIN"))),
    db: Session = Depends(get_db),
):
    proj = authorized_project(db, user, project_id)
    job = import_pfms_csv(db, project=proj, filename=file.filename or "pfms.csv", raw_bytes=await _read_upload(file), actor=user, ip_address=client_ip(request))
    return _serialize_job(job)


@app.get("/api/imports/jobs")
def list_import_jobs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    jobs = (
        db.query(IngestionJob)
        .join(Project, Project.project_id == IngestionJob.project_id)
        .filter(_in_project_jurisdiction(user))
        .order_by(IngestionJob.created_at.desc())
        .limit(100)
        .all()
    )
    return {"jobs": [_serialize_job(j) for j in jobs]}


# ---------------------------------------------------------------------------
# Live DB Dashboard KPIs & Server-Generated MIS Reports
# ---------------------------------------------------------------------------

@app.get("/api/dashboard/summary")
def dashboard_summary(
    state: Optional[str] = None,
    district: Optional[str] = None,
    sector: Optional[str] = None,
    project_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    return compute_mis_summary(db, state=state, district=district, sector=sector, project_id=project_id)


@app.get("/api/reports/mis")
def mis_report(
    format: str = Query(default="json"),
    state: Optional[str] = None,
    district: Optional[str] = None,
    sector: Optional[str] = None,
    project_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    report = compute_mis_summary(db, state=state, district=district, sector=sector, project_id=project_id)
    fmt = format.lower()
    if fmt == "csv":
        return Response(
            content=render_mis_csv(report),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="dharti_mis_report.csv"'},
        )
    if fmt == "pdf":
        return Response(
            content=render_mis_pdf(report),
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="dharti_mis_report.pdf"'},
        )
    return report


# ---------------------------------------------------------------------------
# Automated Alerts & Notification Dispatch Queue
# ---------------------------------------------------------------------------

@app.get("/api/alerts")
def list_alerts(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    user: User = Depends(require_roles(PERSONAL_DATA_ROLES)),
    db: Session = Depends(get_db),
):
    q = db.query(Alert).filter(
        jurisdiction_clause(user, state=Alert.state, district=Alert.district, project_id=Alert.project_id)
    ).order_by(Alert.created_at.desc())
    if status_filter:
        q = q.filter(Alert.status == status_filter.upper())
    items = q.limit(200).all()
    return {
        "alerts": [
            {
                "id": a.id,
                "alert_type": a.alert_type,
                "severity": a.severity,
                "title": a.title,
                "message": a.message,
                "project_id": a.project_id,
                "state": a.state,
                "district": a.district,
                "status": a.status,
                "created_at": a.created_at.isoformat(),
            }
            for a in items
        ],
        "count": len(items),
    }


@app.post("/api/alerts/{alert_id}/acknowledge")
def acknowledge_alert(
    alert_id: int,
    request: Request,
    user: User = Depends(require_roles(("MINISTRY_DOLR", "STATE_REVENUE", "DISTRICT_COLLECTOR", "CALA", "REHAB_OFFICER"))),
    db: Session = Depends(get_db),
):
    alert = db.get(Alert, alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")
    enforce_jurisdiction(user, state=alert.state, district=alert.district, project_id=alert.project_id)
    if alert.status != "OPEN":
        raise HTTPException(status_code=409, detail=f"Alert is already {alert.status}.")
    alert.status = "ACKNOWLEDGED"
    append_audit_event(
        db,
        actor_user_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
        action="ALERT_ACKNOWLEDGED",
        entity_type="ALERT",
        entity_id=str(alert.id),
        ip_address=client_ip(request),
    )
    db.commit()
    return {"id": alert.id, "status": alert.status}


@app.post("/api/alerts/scan")
def trigger_alert_scan(
    user: User = Depends(require_roles(("MINISTRY_DOLR", "DISTRICT_COLLECTOR", "CALA", "STATE_REVENUE", "ADMIN"))),
    db: Session = Depends(get_db),
):
    return scan_statutory_alerts(db)


@app.post("/api/notifications/enqueue", status_code=201)
def queue_notification(
    payload: NotificationEnqueueRequest,
    user: User = Depends(require_roles(("MINISTRY_DOLR", "DISTRICT_COLLECTOR", "CALA", "ADMIN"))),
    db: Session = Depends(get_db),
):
    try:
        item = enqueue_notification(db, channel=payload.channel, recipient=payload.recipient, subject=payload.subject, body=payload.body)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {"id": item.id, "channel": item.channel, "status": item.status}


@app.post("/api/notifications/dispatch")
def dispatch_notifications(
    user: User = Depends(require_roles(("MINISTRY_DOLR", "ADMIN"))),
    db: Session = Depends(get_db),
):
    return dispatch_pending_notifications(db)


@app.get("/api/notifications")
def list_notifications(user: User = Depends(require_roles(PERSONAL_DATA_ROLES)), db: Session = Depends(get_db)):
    # Messages that are not tied to an alert have no district, so only national roles see them.
    items = (
        db.query(NotificationQueue)
        .outerjoin(Alert, Alert.id == NotificationQueue.alert_id)
        .filter(jurisdiction_clause(user, state=Alert.state, district=Alert.district, project_id=Alert.project_id))
        .order_by(NotificationQueue.created_at.desc())
        .limit(100)
        .all()
    )
    return {
        "notifications": [
            {
                "id": n.id,
                "channel": n.channel,
                "recipient": n.recipient,
                "subject": n.subject,
                "status": n.status,
                "attempts": n.attempts,
                "last_error": n.last_error,
                "created_at": n.created_at.isoformat(),
            }
            for n in items
        ]
    }


# ---------------------------------------------------------------------------
# Offline-First Mobile Field Survey Sync (Idempotent + Conflict Detection)
# ---------------------------------------------------------------------------

def _parse_timestamp(value: str, field_name: str) -> datetime:
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(status_code=422, detail=f"{field_name} must be an ISO 8601 timestamp.")
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


@app.post("/api/field-surveys", status_code=201)
def sync_field_survey(
    payload: FieldSurveySyncItem,
    request: Request,
    user: User = Depends(require_roles(("FIELD_SURVEYOR", "CALA", "DISTRICT_COLLECTOR", "ADMIN"))),
    db: Session = Depends(get_db),
):
    existing = db.query(FieldSurvey).filter(FieldSurvey.client_uuid == payload.client_uuid).first()
    if existing:
        if existing.surveyor_user_id != user.id:
            raise HTTPException(status_code=409, detail="This survey ID was already used by another officer.")
        # Idempotent replay from offline queue
        return {"idempotent_replay": True, "sync_status": existing.sync_status, "id": existing.id, "client_uuid": existing.client_uuid}

    proj = authorized_project(db, user, payload.project_id)
    captured = _parse_timestamp(payload.captured_at, "captured_at")
    base_dt = _parse_timestamp(payload.base_updated_at, "base_updated_at") if payload.base_updated_at else None
    parcel = _require_parcel_in_project(db, payload.parcel_id, proj.project_id) if payload.parcel_id is not None else None
    if payload.photo_document_id is not None:
        photo = db.get(Document, payload.photo_document_id)
        if not photo or photo.project_id != proj.project_id:
            raise HTTPException(status_code=422, detail="photo_document_id does not belong to the given project.")
    sync_status = "SYNCED"
    conflict_reason = None

    if parcel and base_dt:
        srv_dt = parcel.updated_at if parcel.updated_at.tzinfo else parcel.updated_at.replace(tzinfo=timezone.utc)
        if srv_dt > base_dt:
            sync_status = "CONFLICT"
            conflict_reason = f"Parcel {parcel.parcel_code} updated on server at {srv_dt.isoformat()} after offline capture baseline."

    sv = FieldSurvey(
        client_uuid=payload.client_uuid,
        project_id=proj.project_id,
        parcel_id=payload.parcel_id,
        surveyor_user_id=user.id,
        surveyor_name=user.full_name,
        latitude=payload.latitude,
        longitude=payload.longitude,
        gps_accuracy_m=payload.gps_accuracy_m,
        measured_area_sqm=payload.measured_area_sqm,
        possession_observed=payload.possession_observed,
        remarks=payload.remarks,
        photo_document_id=payload.photo_document_id,
        captured_at=captured,
        base_updated_at=base_dt,
        sync_status=sync_status,
        conflict_reason=conflict_reason,
    )
    db.add(sv)
    append_audit_event(
        db,
        actor_user_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
        action="FIELD_SURVEY_SYNCED",
        entity_type="FIELD_SURVEY",
        entity_id=payload.client_uuid,
        ip_address=client_ip(request),
        details={"project_id": proj.project_id, "sync_status": sync_status},
    )
    db.commit()
    db.refresh(sv)
    return {"idempotent_replay": False, "id": sv.id, "client_uuid": sv.client_uuid, "sync_status": sv.sync_status, "conflict_reason": sv.conflict_reason}


@app.post("/api/field-surveys/{client_uuid}/resolve")
def resolve_field_survey(
    client_uuid: str,
    payload: FieldSurveyDecision,
    request: Request,
    user: User = Depends(require_roles(("CALA", "DISTRICT_COLLECTOR"))),
    db: Session = Depends(get_db),
):
    """Closes a sync conflict: keep the survey as evidence, or set it aside. The parcel itself is not changed."""
    sv = db.query(FieldSurvey).filter(FieldSurvey.client_uuid == client_uuid).with_for_update().first()
    if not sv:
        raise HTTPException(status_code=404, detail="Field survey not found.")
    authorized_project(db, user, sv.project_id)
    if sv.sync_status != "CONFLICT":
        raise HTTPException(status_code=409, detail="This survey has no open conflict.")
    sv.sync_status = payload.decision
    append_audit_event(
        db,
        actor_user_id=user.id,
        actor_email=user.email,
        actor_role=user.role,
        action=f"FIELD_SURVEY_{payload.decision}",
        entity_type="FIELD_SURVEY",
        entity_id=client_uuid,
        ip_address=client_ip(request),
        details={"reason": payload.reason},
    )
    db.commit()
    return {"client_uuid": client_uuid, "sync_status": sv.sync_status}


@app.get("/api/field-surveys")
def list_field_surveys(project_id: Optional[str] = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = (
        db.query(FieldSurvey)
        .join(Project, Project.project_id == FieldSurvey.project_id)
        .filter(_in_project_jurisdiction(user))
        .order_by(FieldSurvey.synced_at.desc())
    )
    if project_id:
        q = q.filter(FieldSurvey.project_id == project_id)
    rows = q.limit(200).all()
    return {
        "surveys": [
            {
                "id": s.id,
                "client_uuid": s.client_uuid,
                "project_id": s.project_id,
                "parcel_id": s.parcel_id,
                "surveyor_name": s.surveyor_name,
                "latitude": s.latitude,
                "longitude": s.longitude,
                "gps_accuracy_m": s.gps_accuracy_m,
                "measured_area_sqm": s.measured_area_sqm,
                "remarks": s.remarks,
                "possession_observed": s.possession_observed,
                "sync_status": s.sync_status,
                "conflict_reason": s.conflict_reason,
                "captured_at": s.captured_at.isoformat(),
            }
            for s in rows
        ]
    }


# ---------------------------------------------------------------------------
# Persistent SHA-256 Hash-Chained Audit Ledger
# ---------------------------------------------------------------------------

@app.get("/api/audit/events")
def list_audit_events(
    limit: int = Query(default=100, ge=1, le=500),
    user: User = Depends(require_roles(("AUDITOR_CAG", "MINISTRY_DOLR", "ADMIN"))),
    db: Session = Depends(get_db),
):
    rows = db.query(AuditLogEntry).order_by(AuditLogEntry.sequence_no.desc()).limit(limit).all()
    return {
        "events": [
            {
                "sequence_no": r.sequence_no,
                "actor_email": r.actor_email,
                "actor_role": r.actor_role,
                "action": r.action,
                "entity_type": r.entity_type,
                "entity_id": r.entity_id,
                "previous_hash": r.previous_hash,
                "entry_hash": r.entry_hash,
                "recorded_at": r.recorded_at.isoformat(),
            }
            for r in rows
        ]
    }


@app.get("/api/audit/verify")
def verify_audit_endpoint(
    user: User = Depends(require_roles(("AUDITOR_CAG", "MINISTRY_DOLR"))),
    db: Session = Depends(get_db),
):
    return verify_audit_chain(db)


# ---------------------------------------------------------------------------
# Honest Adapter Registry, SSRF-Safe Probes & Real DB Verification
# ---------------------------------------------------------------------------

@app.get("/api/adapters")
def get_adapters():
    return {"adapters": list_adapters()}


@app.post("/api/connectors/test-db")
def connector_test_db(payload: ConnectorDbTestRequest, user: Optional[User] = Depends(get_optional_user)):
    # Connecting to a caller-supplied database is an administrator action.
    if payload.url and (not user or user.role != "ADMIN"):
        raise HTTPException(status_code=403, detail="Only an administrator can test a custom database URL.")
    return test_configured_database(payload.url)


@app.post("/api/connectors/test-service")
def connector_test_service(payload: ConnectorServiceTestRequest):
    if not payload.url:
        return {
            "success": False,
            "service": payload.service,
            "health_status": "URL_REQUIRED",
            "message": "Provide an HTTPS URL within the outbound allowlist.",
        }
    return probe_external_url(payload.service, payload.url)


@app.api_route("/api/scraper/scrape-all", methods=["GET", "POST"])
def scraper_scrape_all():
    adapters = list_adapters()
    results = [
        probe_external_url(a["adapter_id"], a["official_domain"])
        | {"portal_id": a["adapter_id"], "mode": a["mode"], "display_name": a["name"]}
        for a in adapters
    ]
    online_count = sum(1 for r in results if r["success"])
    avg_lat = round(sum(r.get("latency_ms", 0.0) for r in results) / len(results), 2) if results else 0.0
    return {
        "success": online_count > 0,
        "count": len(results),
        "online_count": online_count,
        "average_latency_ms": avg_lat,
        "notice": "Probes report real TLS-verified connectivity only. Unreachable hosts are never reported ONLINE.",
        "portals": results,
    }


@app.get("/api/scraper/single")
def scraper_single(portal_id: str = Query(default="MOEFCC_PARIVESH")):
    adapter = next((a for a in list_adapters() if a["adapter_id"] == portal_id), None)
    if not adapter:
        raise HTTPException(status_code=404, detail=f"Unknown adapter '{portal_id}'.")
    probe = probe_external_url(adapter["adapter_id"], adapter["official_domain"])
    probe["mode"] = adapter["mode"]
    return {"success": probe["success"], "portal": probe}


@app.api_route("/api/scraper/live-scrape", methods=["GET", "POST"])
def scraper_live_scrape(corridor_id: str = Query(default="SYN-HWY-KA-001")):
    return {
        "success": False,
        "corridor_id": corridor_id,
        "status": "LIVE_SCRAPE_NOT_AVAILABLE",
        "mode": "BULK_IMPORT",
        "message": "Government portals (Bhoomi Rashi, PARIVESH, PFMS, eCourts) do not offer open APIs. Use /api/imports/ror-csv, /api/imports/geojson, /api/imports/kml, or /api/imports/pfms-csv.",
    }


# ---------------------------------------------------------------------------
# Native C++17 Computation Endpoints
# ---------------------------------------------------------------------------

@app.post("/api/pci/calculate")
def api_pci_calculate(payload: Dict[str, Any]):
    parcels = payload.get("parcels", [])
    corridor_length = float(payload.get("corridor_length_km", 12.0))
    pci_result = cxx_bridge.compute_pci(corridor_length, parcels)
    unlock_result = cxx_bridge.simulate_unlock(corridor_length, parcels, 5)
    return {
        **pci_result,
        "unlock_priorities": unlock_result.get("candidates", []),
    }


@app.post("/api/contradictions/evaluate")
def api_contradictions(payload: Dict[str, Any]):
    return cxx_bridge.evaluate_contradictions(
        int(payload.get("parcel_id", 101)),
        float(payload.get("ror_area_sqm", 4500.0)),
        float(payload.get("cadastral_area_sqm", 4750.0)),
        str(payload.get("ror_owner", "Demo Owner A")),
        str(payload.get("field_claimant", "Demo Owner B")),
        bool(payload.get("has_active_stay", False)),
        float(payload.get("area_tolerance_percent", 1.0)),
    )


@app.post("/api/award/calculate")
def api_award_calculate(payload: Dict[str, Any]):
    res = cxx_bridge.calculate_award(payload)
    res["statutory_disclaimer"] = (
        "Reference calculation per RFCTLARR Act 2013 First Schedule (Sec 30(3) 12% applies to land market value only). "
        "Confirm state multiplication factors and Second Schedule R&R with DoLR/CALA."
    )
    return res


@app.post("/api/mis/aggregate")
def api_mis_aggregate(payload: Dict[str, Any]):
    return cxx_bridge.aggregate_mis(payload.get("parcels", []))


@app.post("/api/financial/flow")
def api_financial_flow(payload: Dict[str, Any]):
    return cxx_bridge.audit_financial_flow(payload)


@app.post("/api/legal/compliance")
def api_legal_compliance(payload: Dict[str, Any]):
    res = cxx_bridge.audit_legal_compliance(payload)
    res["disclaimer"] = "Drafting aid only. Review petitions and limitation deadlines with DLSA or qualified legal counsel."
    return res


@app.post("/api/kisan/evaluate")
def api_kisan_evaluate(payload: Dict[str, Any]):
    return cxx_bridge.evaluate_kisan_holding(payload)


@app.post("/api/corridor/risk")
def api_corridor_risk(payload: Dict[str, Any]):
    res = cxx_bridge.evaluate_corridor_risk(payload)
    res["model_type"] = "RULES_BASED_DETERMINISTIC"
    return res


@app.post("/api/explain")
def api_explain(payload: Dict[str, Any]):
    return cxx_bridge.explain_statutory(str(payload.get("query", "Explain physical continuity index")))


# ---------------------------------------------------------------------------
# Static Frontend Serving
# ---------------------------------------------------------------------------

if settings.web_dir.exists():
    app.mount("/css", StaticFiles(directory=str(settings.web_dir / "css")), name="css")
    app.mount("/js", StaticFiles(directory=str(settings.web_dir / "js")), name="js")
    if (settings.web_dir / "assets").exists():
        app.mount("/assets", StaticFiles(directory=str(settings.web_dir / "assets")), name="assets")
    if (settings.web_dir / "data").exists():
        app.mount("/data", StaticFiles(directory=str(settings.web_dir / "data")), name="data")
    if (settings.web_dir / "downloads").exists():
        app.mount("/downloads", StaticFiles(directory=str(settings.web_dir / "downloads")), name="downloads")

    @app.get("/")
    @app.get("/index.html")  # where the installed web app starts
    def serve_index():
        return FileResponse(str(settings.web_dir / "index.html"))

    @app.get("/service-worker.js")
    def serve_service_worker():
        return FileResponse(str(settings.web_dir / "service-worker.js"), headers={"Cache-Control": "no-cache"})

    @app.get("/manifest.json")
    def serve_manifest():
        return FileResponse(str(settings.web_dir / "manifest.json"))

    @app.get("/favicon.ico")
    def serve_favicon():
        return FileResponse(str(settings.web_dir / "favicon.ico"))
