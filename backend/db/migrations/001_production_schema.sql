-- =============================================================================
-- DHARTI v2.0 Production PostgreSQL + PostGIS Migration (001)
-- SIH 2026 Problem Statement ID: 26016
-- Recommended Deployment Region: India (AWS ap-south-1 Mumbai / ap-south-2 Hyderabad / NIC MeghRaj)
-- Note: Keep personal identifiers masked/encrypted in accordance with DPDP Act 2023 & Rules 2025.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users & Jurisdiction-Scoped RBAC Sessions
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    designation VARCHAR(128) NOT NULL DEFAULT 'Officer',
    password_hash VARCHAR(512) NOT NULL,
    role VARCHAR(64) NOT NULL,
    jurisdiction_level VARCHAR(32) NOT NULL DEFAULT 'DISTRICT'
        CHECK (jurisdiction_level IN ('NATIONAL', 'STATE', 'DISTRICT', 'PROJECT')),
    jurisdiction_state VARCHAR(64),
    jurisdiction_district VARCHAR(64),
    jurisdiction_project_id VARCHAR(64),
    organization VARCHAR(255) NOT NULL DEFAULT 'DoLR',
    phone_masked VARCHAR(32),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) UNIQUE NOT NULL,
    ip_address VARCHAR(64),
    user_agent VARCHAR(255),
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);

-- 2. Multi-Sector Projects
CREATE TABLE IF NOT EXISTS projects (
    project_id VARCHAR(64) PRIMARY KEY,
    project_name VARCHAR(255) NOT NULL,
    sector VARCHAR(64) NOT NULL
        CHECK (sector IN ('HIGHWAY', 'RAILWAY', 'IRRIGATION', 'INDUSTRIAL_CORRIDOR', 'RENEWABLE_ENERGY', 'URBAN', 'STRATEGIC')),
    corridor_code VARCHAR(64) NOT NULL DEFAULT '',
    requiring_body VARCHAR(255) NOT NULL,
    sponsoring_ministry VARCHAR(255) NOT NULL,
    competent_authority VARCHAR(255) NOT NULL,
    statutory_act VARCHAR(64) NOT NULL
        CHECK (statutory_act IN ('RFCTLARR_2013', 'NH_ACT_1956', 'RAILWAYS_ACT_1989', 'STATE_ACT')),
    state VARCHAR(64) NOT NULL,
    district VARCHAR(64) NOT NULL,
    taluk VARCHAR(64) NOT NULL DEFAULT '',
    alignment_length_km DOUBLE PRECISION NOT NULL DEFAULT 0,
    target_area_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
    notified_area_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
    acquired_area_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
    budget_cr DOUBLE PRECISION NOT NULL DEFAULT 0,
    center_lat DOUBLE PRECISION NOT NULL DEFAULT 20.5937,
    center_lon DOUBLE PRECISION NOT NULL DEFAULT 78.9629,
    alignment_wkt TEXT,
    alignment_geom GEOMETRY(Geometry, 4326),
    status VARCHAR(64) NOT NULL DEFAULT 'ACTIVE',
    data_origin VARCHAR(32) NOT NULL DEFAULT 'SYNTHETIC_DEMO',
    is_synthetic BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_projects_state_district ON projects(state, district);
CREATE INDEX IF NOT EXISTS idx_projects_geom ON projects USING GIST(alignment_geom);

-- 3. Proposals & Stage History (Act-Specific State Machines)
CREATE TABLE IF NOT EXISTS proposals (
    id SERIAL PRIMARY KEY,
    docket_id VARCHAR(64) UNIQUE NOT NULL,
    project_id VARCHAR(64) REFERENCES projects(project_id) ON DELETE SET NULL,
    project_name VARCHAR(255) NOT NULL,
    sector VARCHAR(64) NOT NULL DEFAULT 'HIGHWAY',
    statutory_act VARCHAR(64) NOT NULL DEFAULT 'RFCTLARR_2013',
    requiring_body VARCHAR(255) NOT NULL,
    sponsoring_ministry VARCHAR(255) NOT NULL,
    corridor_code VARCHAR(64) NOT NULL DEFAULT '',
    state VARCHAR(64) NOT NULL,
    district VARCHAR(64) NOT NULL,
    alignment_length_km DOUBLE PRECISION NOT NULL DEFAULT 0,
    target_area_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
    budget_cr DOUBLE PRECISION NOT NULL DEFAULT 0,
    purpose TEXT NOT NULL DEFAULT '',
    current_stage VARCHAR(64) NOT NULL,
    current_gate INT NOT NULL DEFAULT 1,
    status VARCHAR(64) NOT NULL DEFAULT 'IN_PROGRESS',
    stage_deadline_at TIMESTAMPTZ,
    created_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    docket_sha256 VARCHAR(64) NOT NULL,
    is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proposal_stage_history (
    id SERIAL PRIMARY KEY,
    proposal_id INT NOT NULL REFERENCES proposals(id) ON DELETE CASCADE,
    from_stage VARCHAR(64),
    to_stage VARCHAR(64) NOT NULL,
    action VARCHAR(32) NOT NULL CHECK (action IN ('SUBMIT', 'APPROVE', 'SEND_BACK', 'REJECT')),
    actor_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(255) NOT NULL,
    actor_role VARCHAR(64) NOT NULL,
    remarks TEXT NOT NULL DEFAULT '',
    event_sha256 VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Versioned Document Repository
CREATE TABLE IF NOT EXISTS documents (
    id SERIAL PRIMARY KEY,
    doc_uid VARCHAR(64) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    doc_type VARCHAR(64) NOT NULL,
    project_id VARCHAR(64) REFERENCES projects(project_id) ON DELETE SET NULL,
    parcel_id INT,
    current_version INT NOT NULL DEFAULT 1,
    state VARCHAR(64),
    district VARCHAR(64),
    created_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS document_versions (
    id SERIAL PRIMARY KEY,
    document_id INT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    filename VARCHAR(255) NOT NULL,
    mime_type VARCHAR(128) NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    sha256 VARCHAR(64) NOT NULL,
    storage_backend VARCHAR(32) NOT NULL,
    object_key VARCHAR(512) NOT NULL,
    uploaded_by_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    uploaded_by_name VARCHAR(255) NOT NULL DEFAULT 'system',
    change_note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (document_id, version_number)
);
CREATE INDEX IF NOT EXISTS idx_doc_versions_sha256 ON document_versions(sha256);

-- 5. Statutory Notifications
CREATE TABLE IF NOT EXISTS statutory_notifications (
    id SERIAL PRIMARY KEY,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    statutory_act VARCHAR(64) NOT NULL,
    section_code VARCHAR(32) NOT NULL,
    notification_ref VARCHAR(128) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    notified_area_ha DOUBLE PRECISION NOT NULL DEFAULT 0,
    published_at TIMESTAMPTZ NOT NULL,
    objection_deadline_at TIMESTAMPTZ,
    document_id INT REFERENCES documents(id) ON DELETE SET NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    is_synthetic BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Sub-Kilometer Parcels & PostGIS Geometries
CREATE TABLE IF NOT EXISTS parcels (
    id SERIAL PRIMARY KEY,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    parcel_code VARCHAR(64) UNIQUE NOT NULL,
    ulpin VARCHAR(32) UNIQUE NOT NULL,
    state VARCHAR(64) NOT NULL,
    district VARCHAR(64) NOT NULL,
    taluk VARCHAR(64) NOT NULL DEFAULT '',
    village VARCHAR(128) NOT NULL DEFAULT '',
    survey_number VARCHAR(64) NOT NULL,
    sub_division VARCHAR(32) NOT NULL DEFAULT '',
    chainage_start_km DOUBLE PRECISION NOT NULL,
    chainage_end_km DOUBLE PRECISION NOT NULL,
    carriageway_side VARCHAR(16) NOT NULL DEFAULT 'FULL',
    polygon_area_sqm DOUBLE PRECISION NOT NULL,
    ror_area_sqm DOUBLE PRECISION NOT NULL,
    geometry_wkt TEXT,
    geometry_geojson TEXT,
    geom GEOMETRY(Geometry, 4326),
    geometry_valid BOOLEAN NOT NULL DEFAULT TRUE,
    land_category VARCHAR(64) NOT NULL DEFAULT 'AGRICULTURAL',
    is_multi_crop_irrigated BOOLEAN NOT NULL DEFAULT FALSE,
    state_status VARCHAR(64) NOT NULL DEFAULT 'Candidate',
    clearance_status VARCHAR(64) NOT NULL DEFAULT 'PENDING',
    has_court_stay BOOLEAN NOT NULL DEFAULT FALSE,
    stay_case_ref VARCHAR(128),
    has_title_dispute BOOLEAN NOT NULL DEFAULT FALSE,
    sanctioned_amount_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    disbursed_amount_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    possession_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    data_origin VARCHAR(32) NOT NULL DEFAULT 'SYNTHETIC_DEMO',
    is_synthetic BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_parcels_geom ON parcels USING GIST(geom);
CREATE INDEX IF NOT EXISTS idx_parcels_proj_chainage ON parcels(project_id, chainage_start_km, chainage_end_km);

-- 7. Co-Owners & Fractional Shares
CREATE TABLE IF NOT EXISTS parcel_owners (
    id SERIAL PRIMARY KEY,
    parcel_id INT NOT NULL REFERENCES parcels(id) ON DELETE CASCADE,
    owner_name VARCHAR(255) NOT NULL,
    share_percent DOUBLE PRECISION NOT NULL DEFAULT 100.0,
    tenure_type VARCHAR(64) NOT NULL DEFAULT 'Patta',
    id_ref_masked VARCHAR(32),
    bank_account_masked VARCHAR(32),
    verified_against_ror BOOLEAN NOT NULL DEFAULT FALSE,
    disputed BOOLEAN NOT NULL DEFAULT FALSE
);

-- 8. Affected / Displaced Households & R&R Entitlements
CREATE TABLE IF NOT EXISTS households (
    id SERIAL PRIMARY KEY,
    household_code VARCHAR(64) UNIQUE NOT NULL,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    parcel_id INT REFERENCES parcels(id) ON DELETE SET NULL,
    head_name VARCHAR(255) NOT NULL,
    category VARCHAR(64) NOT NULL,
    family_member_count INT NOT NULL DEFAULT 1,
    is_displaced BOOLEAN NOT NULL DEFAULT FALSE,
    is_vulnerable BOOLEAN NOT NULL DEFAULT FALSE,
    has_award_mapping BOOLEAN NOT NULL DEFAULT FALSE,
    has_rnr_mapping BOOLEAN NOT NULL DEFAULT FALSE,
    is_reviewed_ineligible BOOLEAN NOT NULL DEFAULT FALSE,
    speaking_order_ref VARCHAR(128),
    is_synthetic BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rnr_entitlements (
    id SERIAL PRIMARY KEY,
    household_id INT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
    entitlement_type VARCHAR(64) NOT NULL,
    schedule_ref VARCHAR(64) NOT NULL DEFAULT 'RFCTLARR Second Schedule',
    amount_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    disbursed_at TIMESTAMPTZ,
    utr_masked VARCHAR(32)
);

-- 9. Ingestion Jobs, Awards, Payments, Possession & Objections
CREATE TABLE IF NOT EXISTS ingestion_jobs (
    id SERIAL PRIMARY KEY,
    job_uid VARCHAR(64) UNIQUE NOT NULL,
    source_format VARCHAR(32) NOT NULL,
    filename VARCHAR(255) NOT NULL,
    file_sha256 VARCHAR(64) NOT NULL,
    project_id VARCHAR(64),
    records_total INT NOT NULL DEFAULT 0,
    records_accepted INT NOT NULL DEFAULT 0,
    records_quarantined INT NOT NULL DEFAULT 0,
    records_rejected INT NOT NULL DEFAULT 0,
    errors_json TEXT NOT NULL DEFAULT '[]',
    status VARCHAR(32) NOT NULL DEFAULT 'COMPLETED',
    submitted_by VARCHAR(255) NOT NULL DEFAULT 'system',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS awards (
    id SERIAL PRIMARY KEY,
    award_ref VARCHAR(128) UNIQUE NOT NULL,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    parcel_id INT NOT NULL REFERENCES parcels(id) ON DELETE CASCADE,
    statutory_act VARCHAR(64) NOT NULL,
    base_land_value_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    multiplied_land_value_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    assets_value_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    solatium_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    additional_interest_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    sec80_delay_interest_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    total_award_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    declared_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status VARCHAR(32) NOT NULL DEFAULT 'DECLARED',
    document_id INT REFERENCES documents(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    mandate_id VARCHAR(128) UNIQUE NOT NULL,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    parcel_id INT NOT NULL REFERENCES parcels(id) ON DELETE CASCADE,
    owner_name VARCHAR(255) NOT NULL DEFAULT '',
    sanctioned_amount_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    disbursed_amount_inr DOUBLE PRECISION NOT NULL DEFAULT 0,
    utr_number VARCHAR(64),
    utr_masked VARCHAR(32),
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    failure_reason TEXT,
    settled_at TIMESTAMPTZ,
    source_job_id INT REFERENCES ingestion_jobs(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS possession_records (
    id SERIAL PRIMARY KEY,
    parcel_id INT UNIQUE NOT NULL REFERENCES parcels(id) ON DELETE CASCADE,
    panchnama_ref VARCHAR(128) NOT NULL,
    handed_over_to VARCHAR(255) NOT NULL,
    handed_over_by VARCHAR(255) NOT NULL,
    handed_over_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    document_id INT REFERENCES documents(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS objections_grievances (
    id SERIAL PRIMARY KEY,
    docket_ref VARCHAR(64) UNIQUE NOT NULL,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    parcel_id INT REFERENCES parcels(id) ON DELETE SET NULL,
    statutory_section VARCHAR(64) NOT NULL,
    complainant_name VARCHAR(255) NOT NULL,
    summary TEXT NOT NULL,
    filed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sla_due_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    resolution_order_ref VARCHAR(128),
    resolved_at TIMESTAMPTZ
);

-- 10. Offline Field Surveys
CREATE TABLE IF NOT EXISTS field_surveys (
    id SERIAL PRIMARY KEY,
    client_uuid VARCHAR(64) UNIQUE NOT NULL,
    project_id VARCHAR(64) NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    parcel_id INT REFERENCES parcels(id) ON DELETE SET NULL,
    surveyor_user_id INT REFERENCES users(id) ON DELETE SET NULL,
    surveyor_name VARCHAR(255) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    gps_accuracy_m DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    measured_area_sqm DOUBLE PRECISION,
    possession_observed VARCHAR(64) NOT NULL DEFAULT 'ENCUMBERED',
    remarks TEXT NOT NULL DEFAULT '',
    photo_document_id INT REFERENCES documents(id) ON DELETE SET NULL,
    captured_at TIMESTAMPTZ NOT NULL,
    base_updated_at TIMESTAMPTZ,
    sync_status VARCHAR(32) NOT NULL DEFAULT 'SYNCED',
    conflict_reason TEXT,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Automated Alerts, Notification Queue & Append-Only SHA-256 Audit Log
CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    dedup_key VARCHAR(128) UNIQUE NOT NULL,
    alert_type VARCHAR(64) NOT NULL,
    severity VARCHAR(16) NOT NULL DEFAULT 'WARNING',
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    project_id VARCHAR(64),
    state VARCHAR(64),
    district VARCHAR(64),
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_queue (
    id SERIAL PRIMARY KEY,
    alert_id INT REFERENCES alerts(id) ON DELETE SET NULL,
    channel VARCHAR(32) NOT NULL,
    recipient VARCHAR(255) NOT NULL,
    subject VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'QUEUED',
    attempts INT NOT NULL DEFAULT 0,
    last_error TEXT,
    next_retry_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_log (
    id SERIAL PRIMARY KEY,
    sequence_no INT UNIQUE NOT NULL,
    actor_user_id INT,
    actor_email VARCHAR(255) NOT NULL,
    actor_role VARCHAR(64) NOT NULL,
    action VARCHAR(128) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(128) NOT NULL,
    ip_address VARCHAR(64),
    details_json TEXT NOT NULL DEFAULT '{}',
    previous_hash VARCHAR(64) NOT NULL,
    entry_hash VARCHAR(64) NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_log(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_entry_hash ON audit_log(entry_hash);

-- National/State/District/Project Dashboard KPI View
CREATE OR REPLACE VIEW v_dashboard_kpis AS
SELECT
    p.state,
    p.district,
    p.sector,
    p.project_id,
    p.target_area_ha,
    p.notified_area_ha,
    p.acquired_area_ha,
    COUNT(pa.id) AS total_parcels,
    COUNT(pa.id) FILTER (WHERE pa.state_status IN ('ConstructionReady', 'PossessionHandedOver')) AS ready_parcels,
    COUNT(pa.id) FILTER (WHERE pa.has_court_stay) AS stay_parcels,
    COALESCE(SUM(pa.sanctioned_amount_inr), 0) AS total_sanctioned_inr,
    COALESCE(SUM(pa.disbursed_amount_inr), 0) AS total_disbursed_inr
FROM projects p
LEFT JOIN parcels pa ON pa.project_id = p.project_id
GROUP BY p.state, p.district, p.sector, p.project_id, p.target_area_ha, p.notified_area_ha, p.acquired_area_ha;
