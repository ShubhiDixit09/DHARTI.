"""SQLAlchemy engine and session lifecycle management."""

from __future__ import annotations

import asyncio
from pathlib import Path
from typing import AsyncGenerator

from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from backend.config import settings
from backend.db.models import Base

REQUEST_CONNECTIONS = 15


def _normalize_db_url(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://"):]
    if url.startswith("postgresql://") and "+psycopg" not in url:
        return "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


def _build_engine(url: str):
    norm_url = _normalize_db_url(url)
    if norm_url.startswith("sqlite:///"):
        db_file = norm_url[len("sqlite:///"):]
        if db_file and db_file != ":memory:":
            Path(db_file).parent.mkdir(parents=True, exist_ok=True)
        eng = create_engine(
            norm_url,
            connect_args={"check_same_thread": False, "timeout": 30},
            future=True,
        )

        @event.listens_for(eng, "connect")
        def _set_sqlite_pragma(dbapi_conn, _conn_rec):
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA foreign_keys=ON;")
            cur.execute("PRAGMA journal_mode=WAL;")
            cur.close()

        return eng

    return create_engine(
        norm_url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=REQUEST_CONNECTIONS,  # leaves 5 for the alert scanner and startup
        future=True,
    )


engine = _build_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def init_db() -> None:
    """Brings the schema up to date: Alembic on PostgreSQL, create_all on local SQLite."""
    if engine.dialect.name == "postgresql":
        from alembic import command
        from alembic.config import Config

        cfg = Config()
        cfg.set_main_option("script_location", str(Path(__file__).resolve().parent / "migrations"))
        command.upgrade(cfg, "head")
    else:
        Base.metadata.create_all(bind=engine)

    from backend.audit import ensure_audit_head

    with SessionLocal() as db:
        ensure_audit_head(db)


# A request keeps its connection from the login check to the end of the handler, and each of those steps
# needs a worker thread. Without this limit, requests waiting for a connection take every thread, the ones
# holding connections cannot finish, and the server stops answering.
_request_slots = asyncio.Semaphore(REQUEST_CONNECTIONS)


async def get_db() -> AsyncGenerator[Session, None]:
    try:
        await asyncio.wait_for(_request_slots.acquire(), timeout=20)
    except asyncio.TimeoutError:
        raise HTTPException(status_code=503, detail="The server is busy. Try again in a moment.")
    try:
        db = SessionLocal()
        try:
            yield db
        finally:
            await run_in_threadpool(db.close)
    finally:
        _request_slots.release()
