# DHARTI Audit Remediation Matrix (SIH 2026 PS 26016)

Maps every finding from the backend engineering audit to concrete repository fixes and honest external dependencies.

| Audit Item | Status | Implementation |
|---|---|---|
| Hardcoded DB URL/password in code | **FIXED** | Removed from `scripts/dharti_api_server.py`, `scripts/test_db_connection.py`, `.env.example`, and `web/js/live_data_connector.js`. |
| Anonymous Google Drive Apps Script webhook | **FIXED** | Hardcoded URL removed from `src/storage/gdrive_client.cpp`; `scripts/apps_script_vault.js` now requires `DHARTI_VAULT_SECRET` with constant-time compare + path sanitization. Replaced by content-addressed versioned vault in FastAPI. |
| SSRF + disabled TLS (`CERT_NONE` / `-k`) | **FIXED** | `backend/security.py`, `backend/connectors.py`, `src/scrapers/web_scraper.cpp`, and `scripts/dharti_api_server.py` enforce HTTPS allowlists, block private/loopback/metadata IPs, and require verified TLS. |
| Shell injection (`curl` via `popen`) | **FIXED** | POSIX uses `fork`/`execvp` (zero shell); URLs strictly validated against metacharacters. |
| C++ `neon_client.cpp` embedded URL + `psycopg2` | **FIXED** | Credentials passed via env vars only; supports `psycopg` v3 (in `requirements.txt`) with `psycopg2` fallback. |
| Weak FNV-1a in-memory audit ledger | **FIXED** | Upgraded `src/core/event_store.cpp` to RFC 6234 SHA-256 and added persistent DB-backed `audit_log` (`backend/audit.py`) with `/api/audit/verify`. |
| Fake `ONLINE` / `APPROVED` / fake latency / fake Drive IDs | **FIXED** | Removed across `scripts/dharti_api_server.py`, `scripts/scrape_and_parse_gov_data.py`, `src/scrapers/web_scraper.cpp`, and `web/js/live_data_connector.js`. |
| PCI overlap bug (blocked counted as ready) | **FIXED** | Exact sweep-line algorithm in `src/native/pci_engine.cpp` + matching fallback guarded by `dharti_core_abi_version() >= 2`. Regression test verifies ready `[0,10]` + blocked `[4,6]` = `40%`. |
| Gate skipping on `/api/proposals/scrutiny` | **FIXED** | Auth-gated, DB-transactional state machine in `backend/workflow.py` + strict bitmask in `src/native/dharti_c_api.cpp` (real UTC timestamp). |
| Colliding docket IDs & JSON race conditions | **FIXED** | Collision-proof `REQ-YYYY-<SECTOR>-<UUID8>` IDs stored in DB (plus lock + atomic replace in legacy script). |
| RFCTLARR Sec 30(3) interest on assets | **FIXED** | Applies strictly to `multiplied_land_value` in `src/native/award_calculator.cpp`; added Sec 26 sale-deed rule and Sec 80 delay interest. |
| Mixing NH Act 1956 and RFCTLARR 2013 | **FIXED** | Added NH Act Sec 3C (21d), 3G(5) arbitration, and 3H deposit dispute in `src/native/nyayabot_engine.cpp` + distinct state machines in `backend/workflow.py`. |
| Highway-only branding / single-owner coarse parcels | **FIXED** | Normalized DB models + multi-sector seed (HIGHWAY, RAILWAY, IRRIGATION, RENEWABLE_ENERGY) with sub-km parcels, co-owners & shares, households/R&R; Android branding updated to DoLR. |
| Split deployment relative `/api/...` calls | **FIXED** | Unified frontend `fetch()` calls to `(window.DHARTI_API_URL || "") + "/api/..."`. |
| Server-side MIS reports, alerts, offline queue, CI | **IMPLEMENTED** | `backend/reports.py` (JSON/CSV/PDF), `backend/alerts.py` (scanner + retryable queue), `web/js/offline_field_sync.js` (IndexedDB), `tests/python/test_backend_api.py`, `.github/workflows/ci.yml`. |
| Live gov portal APIs (Bhoomi Rashi/PFMS/eCourts/RoR) | **EXTERNAL_DEPENDENCY** | No open public APIs exist for student teams. Implemented official-format bulk importers (`ror-csv`, `geojson`, `kml`, `pfms-csv`) and honest `SANDBOX` / `BULK_IMPORT` adapter registry. |
| NIC Parichay SSO, STQC audit, DLT SMS KYC, eSign/DSC + Sec 63 BSA | **EXTERNAL_DEPENDENCY** | Documented honestly as gov.in pre-production deployment requirements; code provides clean hooks and dry-run modes. |
