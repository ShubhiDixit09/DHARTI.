"""Normalized pan-India SQLAlchemy ORM models for DHARTI (PS 26016).

Covers multi-sector projects (highways, railways, irrigation, industrial corridors,
renewable energy, urban), Act-specific workflows (RFCTLARR 2013, NH Act 1956,
Railways Act 1989, State Acts), parcel co-owners & shares, affected/displaced
households & R&R entitlements, versioned documents, field surveys, alerts,
notifications, RBAC sessions, and append-only SHA-256 hash-chained audit logs.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


# ---------------------------------------------------------------------------
# Identity, Roles & Jurisdiction-Scoped Access Control
# ---------------------------------------------------------------------------

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    designation: Mapped[str] = mapped_column(String(128), nullable=False, default="Officer")
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    # Roles: ADMIN, MINISTRY_DOLR, STATE_REVENUE, DISTRICT_COLLECTOR, CALA,
    #        REQUIRING_BODY, REHAB_OFFICER, FIELD_SURVEYOR, AUDITOR_CAG, CITIZEN
    role: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    # Jurisdiction scoping: NATIONAL, STATE, DISTRICT, PROJECT
    jurisdiction_level: Mapped[str] = mapped_column(String(32), nullable=False, default="DISTRICT")
    jurisdiction_state: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    jurisdiction_district: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    jurisdiction_project_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    organization: Mapped[str] = mapped_column(String(255), nullable=False, default="DoLR")
    phone_masked: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class UserSession(Base):
    __tablename__ = "user_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


# ---------------------------------------------------------------------------
# Multi-Sector Projects, Proposals & Act-Specific State Machines
# ---------------------------------------------------------------------------

class Project(Base):
    __tablename__ = "projects"

    project_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    project_name: Mapped[str] = mapped_column(String(255), nullable=False)
    sector: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    # HIGHWAY, RAILWAY, IRRIGATION, INDUSTRIAL_CORRIDOR, RENEWABLE_ENERGY, URBAN, STRATEGIC
    corridor_code: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    requiring_body: Mapped[str] = mapped_column(String(255), nullable=False)
    sponsoring_ministry: Mapped[str] = mapped_column(String(255), nullable=False)
    competent_authority: Mapped[str] = mapped_column(String(255), nullable=False)
    statutory_act: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    # RFCTLARR_2013, NH_ACT_1956, RAILWAYS_ACT_1989, STATE_ACT
    state: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    district: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    taluk: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    alignment_length_km: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    target_area_ha: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    notified_area_ha: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    acquired_area_ha: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    budget_cr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    # Local Government Directory codes, once the directory is loaded
    state_lgd_code: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    district_lgd_code: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    center_lat: Mapped[float] = mapped_column(Float, nullable=False, default=20.5937)
    center_lon: Mapped[float] = mapped_column(Float, nullable=False, default=78.9629)
    alignment_wkt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(64), nullable=False, default="ACTIVE")
    data_origin: Mapped[str] = mapped_column(String(32), nullable=False, default="SYNTHETIC_DEMO")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    parcels: Mapped[list["Parcel"]] = relationship(back_populates="project", cascade="all, delete-orphan")


class Proposal(Base):
    __tablename__ = "proposals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    docket_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    project_id: Mapped[Optional[str]] = mapped_column(ForeignKey("projects.project_id", ondelete="SET NULL"), nullable=True)
    project_name: Mapped[str] = mapped_column(String(255), nullable=False)
    sector: Mapped[str] = mapped_column(String(64), nullable=False, default="HIGHWAY")
    statutory_act: Mapped[str] = mapped_column(String(64), nullable=False, default="RFCTLARR_2013")
    requiring_body: Mapped[str] = mapped_column(String(255), nullable=False)
    sponsoring_ministry: Mapped[str] = mapped_column(String(255), nullable=False)
    corridor_code: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    state: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    district: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    alignment_length_km: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    target_area_ha: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    budget_cr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    purpose: Mapped[str] = mapped_column(Text, nullable=False, default="")
    current_stage: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    current_gate: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String(64), nullable=False, default="IN_PROGRESS")
    # IN_PROGRESS, SENT_BACK, REJECTED, CLOSED
    stage_deadline_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    docket_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    history: Mapped[list["ProposalStageHistory"]] = relationship(
        back_populates="proposal", cascade="all, delete-orphan", order_by="ProposalStageHistory.id"
    )


class ProposalStageHistory(Base):
    __tablename__ = "proposal_stage_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    proposal_id: Mapped[int] = mapped_column(ForeignKey("proposals.id", ondelete="CASCADE"), nullable=False, index=True)
    from_stage: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    to_stage: Mapped[str] = mapped_column(String(64), nullable=False)
    action: Mapped[str] = mapped_column(String(32), nullable=False)  # SUBMIT, APPROVE, SEND_BACK, REJECT
    actor_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actor_name: Mapped[str] = mapped_column(String(255), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(64), nullable=False)
    remarks: Mapped[str] = mapped_column(Text, nullable=False, default="")
    event_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    proposal: Mapped["Proposal"] = relationship(back_populates="history")


class StatutoryNotification(Base):
    __tablename__ = "statutory_notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    statutory_act: Mapped[str] = mapped_column(String(64), nullable=False)
    section_code: Mapped[str] = mapped_column(String(32), nullable=False)  # e.g. SEC_3A, SEC_3D, SEC_11, SEC_19, SEC_20A
    notification_ref: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    notified_area_ha: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    published_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    objection_deadline_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    # Government order that extended the time limit, when this was published after it
    extension_order_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    document_id: Mapped[Optional[int]] = mapped_column(ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="PUBLISHED")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


# ---------------------------------------------------------------------------
# Parcels, Co-Owners/Shares, Households & R&R Entitlements
# ---------------------------------------------------------------------------

class Parcel(Base):
    __tablename__ = "parcels"
    __table_args__ = (
        Index("idx_parcels_project_chainage", "project_id", "chainage_start_km", "chainage_end_km"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    parcel_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    # NULL when the source file carries no ULPIN or chainage; these are never invented.
    ulpin: Mapped[Optional[str]] = mapped_column(String(32), unique=True, nullable=True, index=True)
    state: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    district: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    taluk: Mapped[str] = mapped_column(String(64), nullable=False, default="")
    village: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    village_lgd_code: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    survey_number: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    sub_division: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    chainage_start_km: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    chainage_end_km: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    carriageway_side: Mapped[str] = mapped_column(String(16), nullable=False, default="FULL")  # LEFT, RIGHT, FULL
    polygon_area_sqm: Mapped[float] = mapped_column(Float, nullable=False)
    ror_area_sqm: Mapped[float] = mapped_column(Float, nullable=False)
    geometry_wkt: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    geometry_geojson: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    geometry_valid: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    land_category: Mapped[str] = mapped_column(String(64), nullable=False, default="AGRICULTURAL")
    is_multi_crop_irrigated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    state_status: Mapped[str] = mapped_column(String(64), nullable=False, default="Candidate", index=True)
    # Candidate, Notified, UnderObjection, Declared, Awarded, PaymentPending, InjunctionImposed,
    # ConstructionReady, PossessionHandedOver, Quarantined, Excluded (objection allowed)
    clearance_status: Mapped[str] = mapped_column(String(64), nullable=False, default="PENDING")
    has_court_stay: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    stay_case_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    has_title_dispute: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sanctioned_amount_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    disbursed_amount_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    possession_status: Mapped[str] = mapped_column(String(32), nullable=False, default="PENDING")
    data_origin: Mapped[str] = mapped_column(String(32), nullable=False, default="SYNTHETIC_DEMO")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project: Mapped["Project"] = relationship(back_populates="parcels")
    owners: Mapped[list["ParcelOwner"]] = relationship(back_populates="parcel", cascade="all, delete-orphan")
    households: Mapped[list["Household"]] = relationship(back_populates="parcel", cascade="all, delete-orphan")


class ParcelOwner(Base):
    __tablename__ = "parcel_owners"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False, index=True)
    owner_name: Mapped[str] = mapped_column(String(255), nullable=False)
    share_percent: Mapped[float] = mapped_column(Float, nullable=False, default=100.0)
    tenure_type: Mapped[str] = mapped_column(String(64), nullable=False, default="Patta")
    # DPDP compliance: never store raw Aadhaar/bank account numbers in plaintext
    id_ref_masked: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    bank_account_masked: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    verified_against_ror: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    disputed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    parcel: Mapped["Parcel"] = relationship(back_populates="owners")


class Household(Base):
    __tablename__ = "households"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    household_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    parcel_id: Mapped[Optional[int]] = mapped_column(ForeignKey("parcels.id", ondelete="SET NULL"), nullable=True, index=True)
    head_name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)  # TitleHolder, Tenant, Artisan, LivelihoodDependent
    family_member_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_displaced: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_vulnerable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    has_award_mapping: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    has_rnr_mapping: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_reviewed_ineligible: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    speaking_order_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    is_synthetic: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    parcel: Mapped[Optional["Parcel"]] = relationship(back_populates="households")
    entitlements: Mapped[list["RnREntitlement"]] = relationship(back_populates="household", cascade="all, delete-orphan")


class RnREntitlement(Base):
    __tablename__ = "rnr_entitlements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    household_id: Mapped[int] = mapped_column(ForeignKey("households.id", ondelete="CASCADE"), nullable=False, index=True)
    entitlement_type: Mapped[str] = mapped_column(String(64), nullable=False)
    # HOUSING_UNIT, ANNUITY_OR_LUMPSUM, SUBSISTENCE_GRANT, TRANSPORT_ALLOWANCE, RESETTLEMENT_ALLOWANCE
    schedule_ref: Mapped[str] = mapped_column(String(64), nullable=False, default="RFCTLARR Second Schedule")
    amount_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="PENDING")  # PENDING, SANCTIONED, DISBURSED
    disbursed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    utr_masked: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)

    household: Mapped["Household"] = relationship(back_populates="entitlements")


# ---------------------------------------------------------------------------
# Awards, Payments, Possession & Objections
# ---------------------------------------------------------------------------

class Award(Base):
    __tablename__ = "awards"
    __table_args__ = (
        # One current award per parcel; corrected ones are kept as SUPERSEDED.
        Index(
            "uq_awards_current_per_parcel", "parcel_id", unique=True,
            sqlite_where=text("status = 'DECLARED'"), postgresql_where=text("status = 'DECLARED'"),
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    award_ref: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False, index=True)
    statutory_act: Mapped[str] = mapped_column(String(64), nullable=False)
    base_land_value_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    multiplied_land_value_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    assets_value_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    solatium_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    additional_interest_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    sec80_delay_interest_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    total_award_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    declared_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    delay_compensation_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    extension_order_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="DECLARED")  # DECLARED, SUPERSEDED
    correction_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    document_id: Mapped[Optional[int]] = mapped_column(ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mandate_id: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id", ondelete="CASCADE"), nullable=False, index=True)
    owner_name: Mapped[str] = mapped_column(String(255), nullable=False, default="")
    sanctioned_amount_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    disbursed_amount_inr: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    utr_number: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    utr_masked: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="PENDING")  # PENDING, ESCROW, SETTLED, FAILED
    failure_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    settled_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    source_job_id: Mapped[Optional[int]] = mapped_column(ForeignKey("ingestion_jobs.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PossessionRecord(Base):
    __tablename__ = "possession_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id", ondelete="CASCADE"), unique=True, nullable=False)
    panchnama_ref: Mapped[str] = mapped_column(String(128), nullable=False)
    handed_over_to: Mapped[str] = mapped_column(String(255), nullable=False)
    handed_over_by: Mapped[str] = mapped_column(String(255), nullable=False)
    notice_served_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    handed_over_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utcnow)
    document_id: Mapped[Optional[int]] = mapped_column(ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)


class CourtStay(Base):
    """A stay order. Without a parcel it covers the whole project and pauses its time limits."""

    __tablename__ = "court_stays"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    parcel_id: Mapped[Optional[int]] = mapped_column(ForeignKey("parcels.id", ondelete="CASCADE"), nullable=True, index=True)
    case_ref: Mapped[str] = mapped_column(String(128), nullable=False)
    court_name: Mapped[str] = mapped_column(String(255), nullable=False)
    stayed_from: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    vacated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    vacation_order_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)


class ObjectionGrievance(Base):
    __tablename__ = "objections_grievances"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    docket_ref: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    parcel_id: Mapped[Optional[int]] = mapped_column(ForeignKey("parcels.id", ondelete="SET NULL"), nullable=True)
    statutory_section: Mapped[str] = mapped_column(String(64), nullable=False)  # NH_3C, RFCTLARR_15, RAILWAYS_20D
    complainant_name: Mapped[str] = mapped_column(String(255), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    filed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    sla_due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="OPEN")  # OPEN, HEARING, RESOLVED, DISMISSED
    hearing_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    decision_reasons: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    resolution_order_ref: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class CitizenGrievance(Base):
    __tablename__ = "citizen_grievances"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    grievance_ref: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    parcel_id: Mapped[Optional[int]] = mapped_column(ForeignKey("parcels.id", ondelete="SET NULL"), nullable=True)
    survey_number: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    applicant_name: Mapped[str] = mapped_column(String(255), nullable=False)
    phone: Mapped[str] = mapped_column(String(10), nullable=False)
    category: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="OPEN")  # OPEN, IN_PROGRESS, RESOLVED
    filed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    reply: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    replied_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


# ---------------------------------------------------------------------------
# Versioned Document Repository
# ---------------------------------------------------------------------------

class Document(Base):
    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    doc_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    doc_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    # GAZETTE, AWARD, ROR, COURT_ORDER, SURVEY_SKETCH, FIELD_PHOTO, PFMS_ADVICE, DPR
    project_id: Mapped[Optional[str]] = mapped_column(ForeignKey("projects.project_id", ondelete="SET NULL"), nullable=True, index=True)
    parcel_id: Mapped[Optional[int]] = mapped_column(ForeignKey("parcels.id", ondelete="SET NULL"), nullable=True, index=True)
    current_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    state: Mapped[str] = mapped_column(String(64), nullable=True, index=True)
    district: Mapped[str] = mapped_column(String(64), nullable=True, index=True)
    created_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    versions: Mapped[list["DocumentVersion"]] = relationship(
        back_populates="document", cascade="all, delete-orphan", order_by="DocumentVersion.version_number"
    )


class DocumentVersion(Base):
    __tablename__ = "document_versions"
    __table_args__ = (UniqueConstraint("document_id", "version_number", name="uq_doc_version"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    document_id: Mapped[int] = mapped_column(ForeignKey("documents.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(128), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    storage_backend: Mapped[str] = mapped_column(String(32), nullable=False)  # local, s3
    object_key: Mapped[str] = mapped_column(String(512), nullable=False)
    uploaded_by_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    uploaded_by_name: Mapped[str] = mapped_column(String(255), nullable=False, default="system")
    change_note: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    document: Mapped["Document"] = relationship(back_populates="versions")


# ---------------------------------------------------------------------------
# Field Surveys (Offline-first PWA sync with idempotency & conflict detection)
# ---------------------------------------------------------------------------

class FieldSurvey(Base):
    __tablename__ = "field_surveys"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    client_uuid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    project_id: Mapped[str] = mapped_column(ForeignKey("projects.project_id", ondelete="CASCADE"), nullable=False, index=True)
    parcel_id: Mapped[Optional[int]] = mapped_column(ForeignKey("parcels.id", ondelete="SET NULL"), nullable=True, index=True)
    surveyor_user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    surveyor_name: Mapped[str] = mapped_column(String(255), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    gps_accuracy_m: Mapped[float] = mapped_column(Float, nullable=False, default=5.0)
    measured_area_sqm: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    possession_observed: Mapped[str] = mapped_column(String(64), nullable=False, default="ENCUMBERED")
    remarks: Mapped[str] = mapped_column(Text, nullable=False, default="")
    photo_document_id: Mapped[Optional[int]] = mapped_column(ForeignKey("documents.id", ondelete="SET NULL"), nullable=True)
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    base_updated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    sync_status: Mapped[str] = mapped_column(String(32), nullable=False, default="SYNCED")  # SYNCED, CONFLICT, ACCEPTED, REJECTED
    conflict_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    synced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


# ---------------------------------------------------------------------------
# Alerts, Notification Queue, Bulk Ingestion Jobs & Append-Only Audit Log
# ---------------------------------------------------------------------------

class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    dedup_key: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    alert_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    # DEADLINE_BREACH, DEADLINE_UPCOMING, UNPAID_AWARD, COURT_STAY, SIA_GAP, SURVEY_CONFLICT
    severity: Mapped[str] = mapped_column(String(16), nullable=False, default="WARNING")  # INFO, WARNING, CRITICAL
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    project_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    state: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    district: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="OPEN")  # OPEN, ACKNOWLEDGED, RESOLVED
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class NotificationQueue(Base):
    __tablename__ = "notification_queue"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    alert_id: Mapped[Optional[int]] = mapped_column(ForeignKey("alerts.id", ondelete="SET NULL"), nullable=True)
    channel: Mapped[str] = mapped_column(String(32), nullable=False)  # IN_APP, EMAIL, SMS_DLT, WHATSAPP
    recipient: Mapped[str] = mapped_column(String(255), nullable=False)
    subject: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="QUEUED")  # QUEUED, SENT, DRY_RUN, FAILED
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    next_retry_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


class InboundMessage(Base):
    """WhatsApp messages already answered."""

    __tablename__ = "inbound_messages"

    message_id: Mapped[str] = mapped_column(String(255), primary_key=True)
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class LgdDistrict(Base):
    __tablename__ = "lgd_districts"

    district_code: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    district_name: Mapped[str] = mapped_column(String(128), nullable=False)
    state_code: Mapped[int] = mapped_column(Integer, nullable=False)
    state_name: Mapped[str] = mapped_column(String(128), nullable=False, index=True)


class LgdVillage(Base):
    __tablename__ = "lgd_villages"

    village_code: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    village_name: Mapped[str] = mapped_column(String(255), nullable=False)
    subdistrict_code: Mapped[int] = mapped_column(Integer, nullable=False)
    subdistrict_name: Mapped[str] = mapped_column(String(128), nullable=False)
    district_code: Mapped[int] = mapped_column(Integer, nullable=False, index=True)


class IngestionJob(Base):
    __tablename__ = "ingestion_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    job_uid: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    source_format: Mapped[str] = mapped_column(String(32), nullable=False)  # ROR_CSV, GEOJSON, KML, PFMS_CSV
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    project_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    records_total: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_accepted: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_quarantined: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_rejected: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    errors_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="COMPLETED")
    submitted_by: Mapped[str] = mapped_column(String(255), nullable=False, default="system")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AuditLogEntry(Base):
    __tablename__ = "audit_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    sequence_no: Mapped[int] = mapped_column(Integer, unique=True, nullable=False, index=True)
    actor_user_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    actor_email: Mapped[str] = mapped_column(String(255), nullable=False)
    actor_role: Mapped[str] = mapped_column(String(64), nullable=False)
    action: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    entity_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    ip_address: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    details_json: Mapped[str] = mapped_column(Text, nullable=False, default="{}")
    previous_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    entry_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AuditHead(Base):
    """Single row holding the tip of the audit chain.

    Updating it takes a row lock, which serializes writers, and comparing it with
    the log exposes deletion of the newest entries.
    """

    __tablename__ = "audit_head"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    last_sequence_no: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_entry_hash: Mapped[str] = mapped_column(String(64), nullable=False, default="")
