"""Environment-driven configuration for the DHARTI production backend.

No secrets, passwords, or webhook URLs are hardcoded in this module.
"""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path
from typing import List

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")


def _split_csv(val: str) -> List[str]:
    return [item.strip() for item in val.split(",") if item.strip()]


@dataclass
class Settings:
    app_name: str = "DHARTI National Land Acquisition & Management Control Plane"
    app_version: str = "v0.39.0"
    env_mode: str = field(default_factory=lambda: os.getenv("ENV_MODE", "development").lower())
    data_residency_region: str = field(default_factory=lambda: os.getenv("DATA_RESIDENCY_REGION", "ap-south-1"))

    # Database: PostgreSQL+PostGIS in production (India region); SQLite fallback for local dev/tests.
    database_url: str = field(
        default_factory=lambda: (
            os.getenv("DHARTI_DB_URL")
            or os.getenv("DATABASE_URL")
            or os.getenv("NEON_DATABASE_URL")
            or f"sqlite:///{(ROOT_DIR / 'data' / 'dharti.db').as_posix()}"
        )
    )

    # Auth / Sessions
    session_secret: str = field(
        default_factory=lambda: os.getenv("DHARTI_SESSION_SECRET") or secrets.token_hex(32)
    )
    session_ttl_hours: int = field(default_factory=lambda: int(os.getenv("SESSION_TTL_HOURS", "12")))
    allow_dev_seed: bool = field(
        default_factory=lambda: os.getenv("ALLOW_DEV_SEED", "true").lower() in ("1", "true", "yes")
    )

    # CORS allowlist (never defaults to wildcard '*')
    frontend_origins: List[str] = field(
        default_factory=lambda: _split_csv(
            os.getenv(
                "FRONTEND_ORIGINS",
                os.getenv("FRONTEND_ORIGIN", "http://localhost:8080,http://127.0.0.1:8080,http://localhost:3000"),
            )
        )
    )

    # Document Vault (content-addressed local dir or India-region S3-compatible object storage)
    vault_backend: str = field(default_factory=lambda: os.getenv("VAULT_BACKEND", "local").lower())
    vault_local_dir: Path = field(
        default_factory=lambda: Path(os.getenv("VAULT_LOCAL_DIR", str(ROOT_DIR / "data" / "vault")))
    )
    # Set only when VAULT_LOCAL_DIR sits on a disk that survives restarts and redeploys.
    vault_local_persistent: bool = field(
        default_factory=lambda: os.getenv("VAULT_LOCAL_PERSISTENT", "false").lower() in ("1", "true", "yes")
    )
    vault_max_upload_bytes: int = field(
        default_factory=lambda: int(os.getenv("VAULT_MAX_UPLOAD_MB", "15")) * 1024 * 1024
    )
    s3_bucket: str = field(default_factory=lambda: os.getenv("S3_BUCKET", ""))
    s3_region: str = field(default_factory=lambda: os.getenv("S3_REGION", "ap-south-1"))
    s3_endpoint_url: str = field(default_factory=lambda: os.getenv("S3_ENDPOINT_URL", ""))
    s3_access_key_id: str = field(default_factory=lambda: os.getenv("S3_ACCESS_KEY_ID", ""))
    s3_secret_access_key: str = field(default_factory=lambda: os.getenv("S3_SECRET_ACCESS_KEY", ""))

    # Outbound SSRF allowlist for adapter health checks
    connector_allowed_hosts: List[str] = field(
        default_factory=lambda: _split_csv(
            os.getenv("CONNECTOR_ALLOWED_HOSTS", ".gov.in,.nic.in,.data.gov.in")
        )
    )

    # Notifications (optional; dry-run logged in DB queue if unset)
    # HTTP email API (Resend format). Use this on hosts that block SMTP, such as Render's free plan.
    email_api_url: str = field(default_factory=lambda: os.getenv("EMAIL_API_URL", "https://api.resend.com/emails"))
    email_api_key: str = field(default_factory=lambda: os.getenv("EMAIL_API_KEY", ""))
    # How often the server looks for missed deadlines and sends queued messages. 0 turns it off.
    alert_scan_minutes: int = field(default_factory=lambda: int(os.getenv("ALERT_SCAN_MINUTES", "15")))
    # WhatsApp Business Platform. The URL is the "messages" endpoint shown in Meta's dashboard:
    # https://graph.facebook.com/<version>/<phone number id>/messages
    whatsapp_api_url: str = field(default_factory=lambda: os.getenv("WHATSAPP_API_URL", ""))
    whatsapp_token: str = field(default_factory=lambda: os.getenv("WHATSAPP_TOKEN", ""))
    whatsapp_app_secret: str = field(default_factory=lambda: os.getenv("WHATSAPP_APP_SECRET", ""))
    whatsapp_verify_token: str = field(default_factory=lambda: os.getenv("WHATSAPP_VERIFY_TOKEN", ""))
    smtp_host: str = field(default_factory=lambda: os.getenv("SMTP_HOST", ""))
    smtp_port: int = field(default_factory=lambda: int(os.getenv("SMTP_PORT", "587")))
    smtp_user: str = field(default_factory=lambda: os.getenv("SMTP_USER", ""))
    smtp_password: str = field(default_factory=lambda: os.getenv("SMTP_PASSWORD", ""))
    smtp_from: str = field(default_factory=lambda: os.getenv("SMTP_FROM", "noreply@dharti.local"))
    sms_provider_url: str = field(default_factory=lambda: os.getenv("SMS_PROVIDER_URL", ""))
    sms_dlt_entity_id: str = field(default_factory=lambda: os.getenv("SMS_DLT_ENTITY_ID", ""))
    sms_api_key: str = field(default_factory=lambda: os.getenv("SMS_API_KEY", ""))

    # Rate limiting (requests per minute per client IP)
    rate_limit_rpm: int = field(default_factory=lambda: int(os.getenv("RATE_LIMIT_RPM", "180")))
    auth_rate_limit_rpm: int = field(default_factory=lambda: int(os.getenv("AUTH_RATE_LIMIT_RPM", "30")))

    # Header the hosting proxy sets with the real client address (Render: CF-Connecting-IP).
    # Leave empty when clients connect directly, otherwise they could forge it.
    client_ip_header: str = field(default_factory=lambda: os.getenv("CLIENT_IP_HEADER", ""))

    # Static frontend path
    web_dir: Path = field(default_factory=lambda: ROOT_DIR / "web")

    @property
    def is_production(self) -> bool:
        return self.env_mode == "production"

    @property
    def is_deployed(self) -> bool:
        """True on any shared server (staging or production), not on a developer machine."""
        return self.env_mode != "development"

    @property
    def vault_problem(self) -> str:
        """Why uploads would not be stored safely, or an empty string when they are."""
        if self.vault_backend == "s3":
            if not (self.s3_bucket and self.s3_access_key_id and self.s3_secret_access_key):
                return "VAULT_BACKEND is s3 but S3_BUCKET, S3_ACCESS_KEY_ID or S3_SECRET_ACCESS_KEY is missing."
            return ""
        if self.vault_backend != "local":
            return f"Unknown VAULT_BACKEND '{self.vault_backend}'."
        if self.is_deployed and not self.vault_local_persistent:
            return "Local vault storage is lost on redeploy. Configure VAULT_BACKEND=s3."
        return ""

    def validate(self) -> None:
        if self.is_deployed and not self.is_postgres:
            raise RuntimeError("DATABASE_URL must point to PostgreSQL when ENV_MODE is staging or production.")

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith(("postgres://", "postgresql://", "postgresql+"))


settings = Settings()
