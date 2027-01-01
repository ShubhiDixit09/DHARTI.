"""Alembic environment. Uses the application's engine, so DATABASE_URL is the only setting."""

from alembic import context
from sqlalchemy import text

from backend.db.models import Base
from backend.db.session import engine

# Any fixed number works; it only has to be the same in every server process.
MIGRATION_LOCK_ID = 26016



def include_object(obj, name, type_, reflected, compare_to):
    # Created in SQL by migration 0002 or by PostGIS itself, so the models don't list them.
    return name not in ("spatial_ref_sys", "geom", "idx_parcels_geom")


with engine.connect() as connection:
    if connection.dialect.name == "postgresql":
        # Several servers can start together; only one may migrate at a time.
        connection.execute(text("SELECT pg_advisory_xact_lock(:id)"), {"id": MIGRATION_LOCK_ID})
    context.configure(connection=connection, target_metadata=Base.metadata, compare_type=True, include_object=include_object)
    with context.begin_transaction():
        context.run_migrations()
    connection.commit()
