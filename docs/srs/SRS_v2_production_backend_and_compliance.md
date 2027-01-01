# SRS v2.0 - Production Backend, Compliance & Multi-Sector Architecture (PS 26016)

**Status:** Implemented, updated in v0.39.0
**Owner Department:** Department of Land Resources (DoLR), Ministry of Rural Development

## 1. Functional Requirements (PS 26016 Alignment)

- **FR-AUTH-01 (Authentication & RBAC):** Salted `scrypt` password hashing, CSPRNG session tokens stored hashed in DB (`user_sessions`), revocation on logout, role enforcement, and jurisdiction scoping (`NATIONAL`, `STATE`, `DISTRICT`, `PROJECT`) applied to single records and to every list. Landowner names are visible only to officials whose role needs them.
- **FR-WF-01 (Act-Specific State Machines):** Dedicated sequential stage graphs for `RFCTLARR_2013`, `NH_ACT_1956`, `RAILWAYS_ACT_1989`, and `STATE_ACT`. Gate skipping is blocked server-side. `SEND_BACK` and `REJECT` require substantive remarks.
- **FR-WF-02 (Safeguard Interlocks):** Blocks award progression if vulnerable SIA households remain unmapped, and blocks possession handover if awarded compensation remains unpaid.
- **FR-WF-03 (Recorded Facts):** A stage can be approved only when its notification, decided objections, awards, payments or possession records exist. `GET /api/projects/{id}/lifecycle` lists what is missing.
- **FR-WF-04 (Legal Clocks):** Time limits run from the gazette publication date in Indian calendar days, exclude project-wide court stays, and accept an extension only where the Act allows one.
- **FR-PCI-01 (Physical Continuity Invariant):** Exact sweep-line evaluation over `[chainage_start_km, chainage_end_km]` clipping overlapping parcels such that blocked segments override ready segments.
- **FR-GIS-01 (Validated Spatial Ingestion):** GeoJSON and KML bulk importers validate polygons with Shapely, quarantine self-intersecting rings, and reject XML DTD/ENTITY payloads. Area is measured on the WGS84 ellipsoid. The survey number joins RoR, GeoJSON and KML records to one parcel.
- **FR-IMP-01 (Department Format Imports):** Normalized RoR CSV importer (co-owners and fractional shares, DPDP masking, >1% area variance quarantine) and PFMS payment advice CSV reconciler. Each PFMS row is one mandate with its own sanctioned amount. Paid amount is the sum of settled mandates and never exceeds the sanctioned amount. Missing values stay empty.
- **FR-VAULT-01 (Versioned Document Vault):** Content-addressed immutable storage with SHA-256 verification on write and download, extension allowlist with content check, monotonic version history, and full audit trail.
- **FR-MIS-01 (Server-Generated Reports):** Live database aggregations filtered by state, district, sector, and project exported as JSON, CSV, and valid PDF 1.4.
- **FR-ALERT-01 (Automated Alerts & Queue):** Deduplicated alert scanner for deadline breaches, upcoming deadlines, unpaid awards, court stays, SIA gaps, and survey conflicts, plus retryable `notification_queue` (`IN_APP`, `EMAIL`, `SMS_DLT`).
- **FR-ALERT-02 (Automatic Scan):** The server scans every `ALERT_SCAN_MINUTES`. Alerts close when the cause is gone and reopen if it returns. Critical alerts are emailed to the district officers without personal details.
- **FR-CASE-UI-01 (Case Record Window):** Signed-in officers import records, record each statutory step, see what blocks the next stage, and open the live project on the dashboard.
- **FR-GRV-01 (Grievances):** Anyone can file a grievance on a project and track it with its reference and phone number. District officers reply; one with no reply after 15 days raises an alert.
- **FR-FIELD-02 (Survey Conflicts):** A survey taken before the parcel changed on the server is kept as a conflict until a CALA or District Collector accepts or rejects it.
- **FR-PRED-01 (Delay Forecast):** For each open case the system forecasts the end of the stage and of the case, grades the delay risk with reasons, and raises an alert before a legal limit is likely to be missed. It states whether finished cases or department targets were used.
- **FR-BOT-01 (Assistant):** Landowners get parcel and grievance status from the database on the website and, when configured, on WhatsApp. No names or bank details are given.
- **FR-LGD-01 (District Codes):** With the Local Government Directory loaded, proposals must use a listed district and projects carry its codes.
- **FR-LGD-02 (Village Codes):** Administrators upload the directory's village lists from the screen. A parcel gets a village code only when its sub-district and village name match exactly one place; otherwise the import says why.
- **FR-DRAFT-01 (Petition Drafts):** NyayaBot drafts for a real parcel state only recorded facts and what the user typed, under the sections of the project's own Act. Everything else is left as a blank. Time limits are checked from the recorded dates.
- **FR-BOT-02 (Project Questions):** The assistant answers project status for anyone, and blockers, delay risk and alerts for signed-in officers of the area. Prepared answers about the example corridor are marked as examples and never shown for a real project.
- **FR-APP-01 (Android App):** The app carries the screens and sends every `/api/` request to the configured server at the same address. It asks for location only when a survey needs it. An emulator check runs on each pull request.
- **NFR-OFFLINE-01 (Web App Without Signal):** A service worker opens the screens without signal after the first visit. It never stores answers from `/api/`.
- **NFR-LOAD-01 (Simultaneous Requests):** Requests beyond the database connection limit wait up to 20 seconds, then get HTTP 503. They never block the others.
- **FR-FIELD-01 (Offline Field Sync):** IndexedDB mobile queue with GPS capture, `client_uuid` idempotency keys, and server-side conflict detection.
- **FR-AUDIT-01 (Append-Only Hash Chain):** Persistent DB `audit_log` chained with RFC 6234 SHA-256 digests and tamper verification endpoint (`/api/audit/verify`) for auditors, the ministry and administrators. A locked `audit_head` row orders simultaneous writers and exposes deleted entries; PostgreSQL triggers block changes.

## 2. Non-Functional & Compliance Requirements

- **Data Residency:** Configured via `DATA_RESIDENCY_REGION=ap-south-1` (AWS Mumbai / Hyderabad / NIC MeghRaj recommended for production PostgreSQL + PostGIS and S3-compatible storage).
- **DPDP Act 2023 / Rules 2025:** Personal identifiers (bank accounts, ID references, phone numbers) are masked in storage and API responses.
- **OWASP & Container Hardening:** Strict CORS allowlist, SSRF host/IP allowlists, verified TLS, rate limiting, security headers, non-root Docker user, structured JSON request logging.
- **External Dependencies Required for Go-Live:** STQC audit, NIC Parichay SSO onboarding, formal MoUs for live Bhoomi Rashi / PFMS / eCourts / state RoR APIs, TRAI DLT registration for SMS, and CCA eSign/DSC + Section 63 BSA certification.
