"""Idempotent synthetic seed data covering multiple infrastructure sectors.

All seeded records are explicitly flagged is_synthetic=True and use clearly
fictional placeholder names, docket refs, and masked IDs to avoid confusing
demonstration data with real government or court records.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.audit import append_audit_event
from backend.config import settings
from backend.db.models import (
    Household,
    ObjectionGrievance,
    Parcel,
    ParcelOwner,
    Payment,
    Project,
    Proposal,
    ProposalStageHistory,
    RnREntitlement,
    StatutoryNotification,
    User,
)
from backend.security import hash_password
from backend.workflow import compute_docket_sha256, get_stages


def ensure_bootstrap_admin(db: Session) -> None:
    """Creates the first administrator on a shared server, from environment variables only."""
    if not settings.is_deployed or db.query(User).filter(User.role == "ADMIN").count() > 0:
        return
    email = os.getenv("DHARTI_BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("DHARTI_BOOTSTRAP_ADMIN_PASSWORD", "")
    if not email or len(password) < 12:
        raise RuntimeError(
            "No administrator exists. Set DHARTI_BOOTSTRAP_ADMIN_EMAIL and a "
            "DHARTI_BOOTSTRAP_ADMIN_PASSWORD of at least 12 characters."
        )
    admin = User(
        email=email,
        full_name="System Administrator",
        designation="Administrator",
        password_hash=hash_password(password),
        role="ADMIN",
        jurisdiction_level="NATIONAL",
    )
    db.add(admin)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()  # another worker created it first
        return
    append_audit_event(
        db,
        actor_email="system@dharti.local",
        actor_role="SYSTEM",
        action="BOOTSTRAP_ADMIN_CREATED",
        entity_type="USER",
        entity_id=str(admin.id),
    )
    db.commit()


def _seed_users(db: Session) -> None:
    if db.query(User).filter(User.role != "ADMIN").count() > 0:
        return
    if settings.is_deployed and len(os.getenv("DHARTI_DEMO_PASSWORD", "")) < 12:
        # The built-in demo passwords are public in this repository.
        raise RuntimeError("Set DHARTI_DEMO_PASSWORD (12+ characters) before seeding demo users on a shared server.")
    admin_email = os.getenv("DHARTI_BOOTSTRAP_ADMIN_EMAIL", "admin@dharti.local")
    admin_pw = os.getenv("DHARTI_BOOTSTRAP_ADMIN_PASSWORD", "DhartiAdmin#2026")
    demo_pw = os.getenv("DHARTI_DEMO_PASSWORD", "DhartiDemo#2026")

    users = [
        User(
            email=admin_email,
            full_name="System Administrator (Synthetic)",
            designation="Control Plane Admin",
            password_hash=hash_password(admin_pw),
            role="ADMIN",
            jurisdiction_level="NATIONAL",
            organization="DoLR Sandbox",
            phone_masked="XXXXXX0001",
        ),
        User(
            email="dolr.ministry@dharti.local",
            full_name="Ministry Reviewer (Synthetic)",
            designation="Joint Secretary, DoLR",
            password_hash=hash_password(demo_pw),
            role="MINISTRY_DOLR",
            jurisdiction_level="NATIONAL",
            organization="Department of Land Resources (MoRD)",
            phone_masked="XXXXXX0002",
        ),
        User(
            email="collector.blr-rural@dharti.local",
            full_name="District Collector - Demo KA",
            designation="District Collector",
            password_hash=hash_password(demo_pw),
            role="DISTRICT_COLLECTOR",
            jurisdiction_level="DISTRICT",
            jurisdiction_state="Karnataka",
            jurisdiction_district="Bengaluru Rural",
            organization="District Administration (Sandbox)",
            phone_masked="XXXXXX0003",
        ),
        User(
            email="cala.bharuch@dharti.local",
            full_name="CALA Officer - Demo GJ",
            designation="Competent Authority (LA)",
            password_hash=hash_password(demo_pw),
            role="CALA",
            jurisdiction_level="DISTRICT",
            jurisdiction_state="Gujarat",
            jurisdiction_district="Bharuch",
            organization="Revenue Department (Sandbox)",
            phone_masked="XXXXXX0004",
        ),
        User(
            email="nhai.piu@dharti.local",
            full_name="Requiring Agency Officer (Synthetic)",
            designation="Project Director",
            password_hash=hash_password(demo_pw),
            role="REQUIRING_BODY",
            jurisdiction_level="NATIONAL",
            organization="Infrastructure Requiring Agency (Sandbox)",
            phone_masked="XXXXXX0005",
        ),
        User(
            email="surveyor.demo@dharti.local",
            full_name="Field Surveyor (Synthetic)",
            designation="Amin / Revenue Surveyor",
            password_hash=hash_password(demo_pw),
            role="FIELD_SURVEYOR",
            jurisdiction_level="DISTRICT",
            jurisdiction_state="Karnataka",
            jurisdiction_district="Bengaluru Rural",
            organization="Field Survey Unit (Sandbox)",
            phone_masked="XXXXXX0006",
        ),
        User(
            email="auditor.cag@dharti.local",
            full_name="Read-Only Statutory Auditor (Synthetic)",
            designation="Audit Inspector",
            password_hash=hash_password(demo_pw),
            role="AUDITOR_CAG",
            jurisdiction_level="NATIONAL",
            organization="Statutory Audit Office (Sandbox)",
            phone_masked="XXXXXX0007",
        ),
    ]
    if db.query(User).filter(User.role == "ADMIN").count() > 0:
        users = [u for u in users if u.role != "ADMIN"]
    db.add_all(users)
    db.flush()


def seed_database(db: Session) -> None:
    _seed_users(db)
    if db.query(Project).count() > 0:
        db.commit()
        return

    now = datetime.now(timezone.utc)
    projects = [
        Project(
            project_id="SYN-HWY-KA-001",
            project_name="Southern Corridor Package IV [SYNTHETIC DEMO]",
            sector="HIGHWAY",
            corridor_code="DEMO-NE-7",
            requiring_body="Highway Agency (Demo)",
            sponsoring_ministry="Ministry of Road Transport & Highways (MoRTH)",
            competent_authority="CALA Bengaluru Rural (Demo)",
            statutory_act="NH_ACT_1956",
            state="Karnataka",
            district="Bengaluru Rural",
            taluk="Devanahalli",
            alignment_length_km=2.4,
            target_area_ha=14.4,
            notified_area_ha=14.4,
            acquired_area_ha=9.6,
            budget_cr=95.0,
            center_lat=13.1986,
            center_lon=77.7066,
            data_origin="SYNTHETIC_DEMO",
            is_synthetic=True,
        ),
        Project(
            project_id="SYN-RLY-GJ-002",
            project_name="Western Freight Feeder Siding [SYNTHETIC DEMO]",
            sector="RAILWAY",
            corridor_code="DEMO-DFC-04",
            requiring_body="Rail Freight Agency (Demo)",
            sponsoring_ministry="Ministry of Railways",
            competent_authority="CALA Bharuch (Demo)",
            statutory_act="RAILWAYS_ACT_1989",
            state="Gujarat",
            district="Bharuch",
            taluk="Ankleshwar",
            alignment_length_km=1.6,
            target_area_ha=9.2,
            notified_area_ha=9.2,
            acquired_area_ha=5.5,
            budget_cr=68.0,
            center_lat=21.7051,
            center_lon=72.9959,
            data_origin="SYNTHETIC_DEMO",
            is_synthetic=True,
        ),
        Project(
            project_id="SYN-IRR-MP-003",
            project_name="Narmada Branch Canal Extension [SYNTHETIC DEMO]",
            sector="IRRIGATION",
            corridor_code="DEMO-CANAL-03",
            requiring_body="Water Resources Dept (Demo)",
            sponsoring_ministry="Ministry of Jal Shakti",
            competent_authority="District Collector Hoshangabad (Demo)",
            statutory_act="RFCTLARR_2013",
            state="Madhya Pradesh",
            district="Narmadapuram",
            taluk="Pipariya",
            alignment_length_km=1.2,
            target_area_ha=7.5,
            notified_area_ha=7.5,
            acquired_area_ha=4.0,
            budget_cr=42.0,
            center_lat=22.7520,
            center_lon=78.3520,
            data_origin="SYNTHETIC_DEMO",
            is_synthetic=True,
        ),
        Project(
            project_id="SYN-REN-RJ-004",
            project_name="Solar Park Grid Evacuation Link [SYNTHETIC DEMO]",
            sector="RENEWABLE_ENERGY",
            corridor_code="DEMO-SOLAR-04",
            requiring_body="Renewable Transmission Agency (Demo)",
            sponsoring_ministry="Ministry of New & Renewable Energy",
            competent_authority="District Collector Jaisalmer (Demo)",
            statutory_act="RFCTLARR_2013",
            state="Rajasthan",
            district="Jaisalmer",
            taluk="Pokhran",
            alignment_length_km=1.0,
            target_area_ha=12.0,
            notified_area_ha=12.0,
            acquired_area_ha=12.0,
            budget_cr=31.5,
            center_lat=26.9157,
            center_lon=71.9189,
            data_origin="SYNTHETIC_DEMO",
            is_synthetic=True,
        ),
    ]
    db.add_all(projects)
    db.flush()

    # Sub-kilometer realistic parcel granularity (200m - 300m segments, overlapping side demo included!)
    ka_parcels = []
    for i in range(12):
        s_km = round(i * 0.2, 2)
        e_km = round((i + 1) * 0.2, 2)
        stay = (i == 5)
        unpaid = (i == 8)
        status = "InjunctionImposed" if stay else ("Awarded" if unpaid else "ConstructionReady")
        sanc = 4_200_000.0 + i * 150_000.0
        disb = 0.0 if (stay or unpaid) else sanc
        lat = 13.195 + i * 0.0018
        lon = 77.702 + i * 0.0018
        p = Parcel(
            project_id="SYN-HWY-KA-001",
            parcel_code=f"SYN-KA-{101 + i}",
            ulpin=f"SYNKA0000{101 + i:05d}",
            state="Karnataka",
            district="Bengaluru Rural",
            taluk="Devanahalli",
            village="Demo Village A",
            survey_number=f"{101 + i}/1",
            sub_division="A",
            chainage_start_km=s_km,
            chainage_end_km=e_km,
            carriageway_side="LEFT" if stay else "FULL",
            polygon_area_sqm=8500.0 + i * 200.0,
            ror_area_sqm=8500.0 + i * 200.0,
            geometry_wkt=f"POLYGON(({lon:.5f} {lat:.5f}, {lon+0.001:.5f} {lat:.5f}, {lon+0.001:.5f} {lat+0.001:.5f}, {lon:.5f} {lat+0.001:.5f}, {lon:.5f} {lat:.5f}))",
            geometry_valid=True,
            state_status=status,
            clearance_status="APPROVED",
            has_court_stay=stay,
            stay_case_ref="SYN-WP-001/2026" if stay else None,
            has_title_dispute=stay,
            sanctioned_amount_inr=sanc,
            disbursed_amount_inr=disb,
            possession_status="PENDING" if (stay or unpaid) else "HANDED_OVER",
            data_origin="SYNTHETIC_DEMO",
            is_synthetic=True,
        )
        db.add(p)
        db.flush()
        # Co-owners with fractional shares totaling 100%
        db.add_all(
            [
                ParcelOwner(parcel_id=p.id, owner_name=f"Demo Co-Owner {i + 1}A", share_percent=60.0, id_ref_masked=f"XXXX{1000+i}", bank_account_masked=f"XXXXXX{2000+i}", verified_against_ror=True),
                ParcelOwner(parcel_id=p.id, owner_name=f"Demo Co-Owner {i + 1}B", share_percent=40.0, id_ref_masked=f"XXXX{3000+i}", bank_account_masked=f"XXXXXX{4000+i}", verified_against_ror=not stay, disputed=stay),
            ]
        )
        ka_parcels.append(p)

    # Overlapping ready FULL carriageway parcel over blocked LEFT parcel at 1.0 - 1.2 km
    # Demonstrates our fixed sweep-line PCI engine does NOT mark blocked overlap as ready!
    overlap_p = Parcel(
        project_id="SYN-HWY-KA-001",
        parcel_code="SYN-KA-113R",
        ulpin="SYNKA000000113",
        state="Karnataka",
        district="Bengaluru Rural",
        taluk="Devanahalli",
        village="Demo Village A",
        survey_number="106/2",
        sub_division="R",
        chainage_start_km=1.0,
        chainage_end_km=1.2,
        carriageway_side="RIGHT",
        polygon_area_sqm=4200.0,
        ror_area_sqm=4200.0,
        state_status="ConstructionReady",
        sanctioned_amount_inr=2_100_000.0,
        disbursed_amount_inr=2_100_000.0,
        possession_status="HANDED_OVER",
        data_origin="SYNTHETIC_DEMO",
        is_synthetic=True,
    )
    db.add(overlap_p)

    # Add sub-km parcels for Railway, Irrigation, Renewable Energy projects
    for proj_id, st, dist, prefix, count in [
        ("SYN-RLY-GJ-002", "Gujarat", "Bharuch", "SYN-GJ", 8),
        ("SYN-IRR-MP-003", "Madhya Pradesh", "Narmadapuram", "SYN-MP", 6),
        ("SYN-REN-RJ-004", "Rajasthan", "Jaisalmer", "SYN-RJ", 5),
    ]:
        for i in range(count):
            ready = (proj_id == "SYN-REN-RJ-004") or (i % 3 != 1)
            sanc = 3_100_000.0
            db.add(
                Parcel(
                    project_id=proj_id,
                    parcel_code=f"{prefix}-{201 + i}",
                    ulpin=f"{prefix.replace('-', '')}000{201 + i:04d}",
                    state=st,
                    district=dist,
                    taluk="Demo Taluk",
                    village="Demo Village",
                    survey_number=f"{201 + i}",
                    chainage_start_km=round(i * 0.2, 2),
                    chainage_end_km=round((i + 1) * 0.2, 2),
                    polygon_area_sqm=7500.0,
                    ror_area_sqm=7500.0,
                    state_status="ConstructionReady" if ready else "Awarded",
                    sanctioned_amount_inr=sanc,
                    disbursed_amount_inr=sanc if ready else 0.0,
                    possession_status="HANDED_OVER" if ready else "PENDING",
                    data_origin="SYNTHETIC_DEMO",
                    is_synthetic=True,
                )
            )
    db.flush()

    # Paid totals are always derived from payments, so the demo parcels need matching ones.
    for paid in db.query(Parcel).filter(Parcel.disbursed_amount_inr > 0).all():
        db.add(
            Payment(
                mandate_id=f"SYN-MANDATE-{paid.parcel_code}",
                project_id=paid.project_id,
                parcel_id=paid.id,
                owner_name="Demo Beneficiary (Synthetic)",
                sanctioned_amount_inr=paid.sanctioned_amount_inr,
                disbursed_amount_inr=paid.disbursed_amount_inr,
                status="SETTLED",
                settled_at=now,
            )
        )

    # Affected & Displaced Households + R&R Entitlements
    hh1 = Household(
        household_code="SYN-HH-001",
        project_id="SYN-HWY-KA-001",
        parcel_id=ka_parcels[0].id,
        head_name="Demo Family Head 1",
        category="TitleHolder",
        family_member_count=5,
        is_displaced=True,
        is_vulnerable=False,
        has_award_mapping=True,
        has_rnr_mapping=True,
        is_synthetic=True,
    )
    hh2 = Household(
        household_code="SYN-HH-002",
        project_id="SYN-IRR-MP-003",
        head_name="Demo Tenant Family 2",
        category="Tenant",
        family_member_count=4,
        is_displaced=True,
        is_vulnerable=True,
        has_award_mapping=False,
        has_rnr_mapping=False,
        is_synthetic=True,
    )
    db.add_all([hh1, hh2])
    db.flush()
    db.add(
        RnREntitlement(
            household_id=hh1.id,
            entitlement_type="SUBSISTENCE_GRANT",
            amount_inr=36000.0,
            status="DISBURSED",
            disbursed_at=now - timedelta(days=5),
            utr_masked="XXXXXX9101",
        )
    )

    # Statutory notifications & overdue objection sample for alerts engine
    db.add(
        StatutoryNotification(
            project_id="SYN-HWY-KA-001",
            statutory_act="NH_ACT_1956",
            section_code="SEC3A_PRELIM",
            notification_ref="SYN-SO-2026-0001",
            title="Synthetic Sec 3A Preliminary Notice",
            notified_area_ha=14.4,
            published_at=now - timedelta(days=25),
            objection_deadline_at=now - timedelta(days=4),
            status="PUBLISHED",
            is_synthetic=True,
        )
    )
    db.add(
        ObjectionGrievance(
            docket_ref="SYN-OBJ-2026-01",
            project_id="SYN-HWY-KA-001",
            parcel_id=ka_parcels[5].id,
            statutory_section="NH_3C",
            complainant_name="Demo Objector 1",
            summary="Synthetic boundary/access objection under NH Act Section 3C.",
            filed_at=now - timedelta(days=25),
            sla_due_at=now - timedelta(days=4),
            status="OPEN",
        )
    )

    # Proposals across distinct statutory acts
    for docket, proj_id, pname, sector, act, st, dist, stage_idx in [
        ("REQ-2026-HWY-SYN01", "SYN-HWY-KA-001", "Southern Corridor Package IV [SYNTHETIC]", "HIGHWAY", "NH_ACT_1956", "Karnataka", "Bengaluru Rural", 3),
        ("REQ-2026-RLY-SYN02", "SYN-RLY-GJ-002", "Western Freight Feeder Siding [SYNTHETIC]", "RAILWAY", "RAILWAYS_ACT_1989", "Gujarat", "Bharuch", 2),
        ("REQ-2026-IRR-SYN03", "SYN-IRR-MP-003", "Narmada Branch Canal Extension [SYNTHETIC]", "IRRIGATION", "RFCTLARR_2013", "Madhya Pradesh", "Narmadapuram", 4),
    ]:
        stages = get_stages(act)
        st_spec = stages[stage_idx]
        prop = Proposal(
            docket_id=docket,
            project_id=proj_id,
            project_name=pname,
            sector=sector,
            statutory_act=act,
            requiring_body="Requiring Agency (Synthetic)",
            sponsoring_ministry="Central Ministry (Synthetic)",
            corridor_code=proj_id,
            state=st,
            district=dist,
            alignment_length_km=2.0,
            target_area_ha=12.0,
            budget_cr=75.0,
            purpose="Synthetic multi-sector demonstration requisition.",
            current_stage=st_spec.code,
            current_gate=st_spec.gate_number,
            status="IN_PROGRESS",
            stage_deadline_at=now + timedelta(days=st_spec.deadline_days or 30),
            docket_sha256="",
            is_synthetic=True,
        )
        prop.docket_sha256 = compute_docket_sha256(prop)
        db.add(prop)
        db.flush()
        db.add(
            ProposalStageHistory(
                proposal_id=prop.id,
                from_stage=None,
                to_stage=st_spec.code,
                action="SUBMIT",
                actor_name="Seed Initializer",
                actor_role="ADMIN",
                remarks="Synthetic baseline seed record.",
                event_sha256=prop.docket_sha256,
            )
        )

    append_audit_event(
        db,
        actor_email="system@dharti.local",
        actor_role="SYSTEM",
        action="DATABASE_SEEDED",
        entity_type="SYSTEM",
        entity_id="DHARTI_V2",
        details={"is_synthetic": True, "projects_seeded": len(projects)},
    )
    db.commit()
