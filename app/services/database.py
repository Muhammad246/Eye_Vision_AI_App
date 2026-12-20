from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sqlite3
from app import settings
from typing import Any
import uuid

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DEFAULT_DB_PATH = BASE_DIR / "eye_vision.db"
UPLOADS_DIR = Path(os.getenv("UPLOADS_DIR") or BASE_DIR / "uploads")


def get_db_path() -> Path:
    """Resolve the configured SQLite database file path."""
    env_path = os.getenv("DATABASE_PATH")
    if env_path:
        return Path(env_path)
    return DEFAULT_DB_PATH


@contextmanager
def get_connection():
    """Provide a SQLite connection with row access by column name."""
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), timeout=settings.BUSY_MS / 1000)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    """Migrate in one transaction. Existing ownerless rows remain quarantined."""
    with get_connection() as conn:
        if os.getenv("SQLITE_WAL") == "1":
            if conn.execute("PRAGMA journal_mode=WAL").fetchone()[0] != "wal":
                raise RuntimeError("WAL unavailable")
        conn.execute("BEGIN IMMEDIATE")
        conn.execute("""CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY NOT NULL, full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
            created_at TEXT NOT NULL, updated_at TEXT NOT NULL
        )""")
        conn.execute("""CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL REFERENCES users(id),
            digest TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL
        )""")
        conn.execute("CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS analyses (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL REFERENCES users(id),
                filename TEXT NOT NULL,
                stored_filename TEXT NOT NULL,
                image_url TEXT NOT NULL,
                content_type TEXT NOT NULL,
                crop_detected TEXT NOT NULL,
                severity TEXT NOT NULL,
                predicted_disease TEXT,
                confidence REAL,
                overall_health TEXT,
                additional_notes TEXT,
                diseases_json TEXT NOT NULL,
                treatments_json TEXT NOT NULL,
                raw_result_json TEXT NOT NULL,
                batch_id TEXT,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute("""CREATE TABLE IF NOT EXISTS usage_day(
            day TEXT NOT NULL, owner TEXT NOT NULL, images INTEGER NOT NULL DEFAULT 0,
            attempts INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,owner))""")
        conn.execute("""CREATE TABLE IF NOT EXISTS submissions(
            owner TEXT NOT NULL REFERENCES users(id), fingerprint TEXT NOT NULL,
            expires INTEGER NOT NULL, PRIMARY KEY(owner,fingerprint))""")
        conn.execute("CREATE INDEX IF NOT EXISTS submission_expiry ON submissions(expires)")
        if "user_id" not in {row["name"] for row in conn.execute("PRAGMA table_info(analyses)")}:
            conn.execute("ALTER TABLE analyses ADD COLUMN user_id TEXT REFERENCES users(id)")
        conn.execute("""CREATE TRIGGER IF NOT EXISTS require_owner BEFORE INSERT ON analyses
            WHEN NEW.user_id IS NULL BEGIN SELECT RAISE(ABORT, 'Missing owner'); END""")
        conn.execute("""CREATE TRIGGER IF NOT EXISTS immutable_owner BEFORE UPDATE OF user_id ON analyses
            WHEN NEW.user_id IS NOT OLD.user_id BEGIN SELECT RAISE(ABORT, 'Immutable owner'); END""")
        conn.execute("CREATE INDEX IF NOT EXISTS owner_history ON analyses(user_id, created_at DESC)")
        conn.execute("CREATE INDEX IF NOT EXISTS owner_images ON analyses(user_id, stored_filename)")
        if conn.execute("PRAGMA foreign_key_check").fetchone():
            raise RuntimeError("Database foreign key check failed")
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON analyses (created_at DESC)"
        )
        conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_analyses_severity ON analyses (severity)"
        )


def _extract_primary_prediction(diseases: list[dict[str, Any]]) -> tuple[str | None, float | None]:
    """Return the highest-confidence disease name and score from a diseases list."""
    if not diseases:
        return None, None

    top = max(
        diseases,
        key=lambda item: float(item.get("confidence", 0.0) or 0.0),
    )
    name = top.get("name")
    raw_conf = top.get("confidence")
    confidence = float(raw_conf) if raw_conf is not None else None
    return name, confidence


def save_analysis(
    *,
    user_id: str,
    filename: str,
    stored_filename: str,
    content_type: str,
    result: dict[str, Any],
    batch_id: str | None = None,
) -> dict[str, Any]:
    """Persist a completed crop disease analysis record and return its metadata."""
    analysis_id = uuid.uuid4().hex
    created_at = datetime.now(timezone.utc).isoformat()
    image_url = f"/uploads/{stored_filename}"

    diseases = result.get("diseases") or []
    treatments = result.get("treatments") or []
    crop_detected = str(result.get("crop_detected") or "Unknown")
    severity = str(result.get("severity") or "unknown")
    overall_health = result.get("overall_health")
    additional_notes = result.get("additional_notes")
    predicted_disease, confidence = _extract_primary_prediction(diseases)

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO analyses (user_id,
                id,
                filename,
                stored_filename,
                image_url,
                content_type,
                crop_detected,
                severity,
                predicted_disease,
                confidence,
                overall_health,
                additional_notes,
                diseases_json,
                treatments_json,
                raw_result_json,
                batch_id,
                created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id, analysis_id,
                filename,
                stored_filename,
                image_url,
                content_type,
                crop_detected,
                severity,
                predicted_disease,
                confidence,
                overall_health,
                additional_notes,
                json.dumps(diseases),
                json.dumps(treatments),
                json.dumps(result),
                batch_id,
                created_at,
            ),
        )

    return {
        "id": analysis_id,
        "filename": filename,
        "stored_filename": stored_filename,
        "image_url": image_url,
        "content_type": content_type,
        "crop_detected": crop_detected,
        "severity": severity,
        "predicted_disease": predicted_disease,
        "confidence": confidence,
        "overall_health": overall_health,
        "additional_notes": additional_notes,
        "diseases": diseases,
        "treatments": treatments,
        "result": result,
        "batch_id": batch_id,
        "created_at": created_at,
    }


def _row_to_summary(row: sqlite3.Row) -> dict[str, Any]:
    diseases = json.loads(row["diseases_json"])
    treatments = json.loads(row["treatments_json"])
    return {
        "id": row["id"],
        "filename": row["filename"],
        "image_url": row["image_url"],
        "content_type": row["content_type"],
        "crop_detected": row["crop_detected"],
        "severity": row["severity"],
        "predicted_disease": row["predicted_disease"],
        "confidence": row["confidence"],
        "overall_health": row["overall_health"],
        "diseases_count": len(diseases),
        "treatments_count": len(treatments),
        "batch_id": row["batch_id"],
        "created_at": row["created_at"],
    }


def _row_to_detail(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "filename": row["filename"],
        "stored_filename": row["stored_filename"],
        "image_url": row["image_url"],
        "content_type": row["content_type"],
        "crop_detected": row["crop_detected"],
        "severity": row["severity"],
        "predicted_disease": row["predicted_disease"],
        "confidence": row["confidence"],
        "overall_health": row["overall_health"],
        "additional_notes": row["additional_notes"],
        "diseases": json.loads(row["diseases_json"]),
        "treatments": json.loads(row["treatments_json"]),
        "result": json.loads(row["raw_result_json"]),
        "batch_id": row["batch_id"],
        "created_at": row["created_at"],
    }


def list_analyses(
    *,
    user_id: str,
    limit: int = 20,
    offset: int = 0,
    search: str | None = None,
    severity: str | None = None,
    sort: str = "newest",
) -> dict[str, Any]:
    """Query paginated analysis records plus owner summary statistics."""
    conditions: list[str] = ["user_id = ?"]
    params: list[Any] = [user_id]

    if search and search.strip():
        term = f"%{search.strip().lower()}%"
        conditions.append(
            "(LOWER(crop_detected) LIKE ? OR LOWER(COALESCE(predicted_disease, '')) LIKE ? OR LOWER(filename) LIKE ?)"
        )
        params.extend([term, term, term])

    if severity and severity.strip():
        conditions.append("LOWER(severity) = ?")
        params.append(severity.strip().lower())

    where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    order_direction = "ASC" if sort == "oldest" else "DESC"

    with get_connection() as conn:
        total_row = conn.execute(
            f"SELECT COUNT(*) AS count FROM analyses {where_clause}",
            params,
        ).fetchone()
        total = int(total_row["count"]) if total_row else 0

        rows = conn.execute(
            f"""
            SELECT *
            FROM analyses
            {where_clause}
            ORDER BY created_at {order_direction}, rowid {order_direction}
            LIMIT ? OFFSET ?
            """,
            [*params, limit, offset],
        ).fetchall()

        stats_row = conn.execute(
            """
            SELECT
                COUNT(*) AS total_analyses,
                COALESCE(SUM(CASE WHEN LOWER(severity) = 'healthy' THEN 1 ELSE 0 END), 0) AS healthy_count,
                COALESCE(SUM(CASE WHEN LOWER(severity) != 'healthy' THEN 1 ELSE 0 END), 0) AS diseased_count,
                AVG(confidence) AS average_confidence
            FROM analyses WHERE user_id = ?
            """, (user_id,)
        ).fetchone()

        severity_rows = conn.execute(
            """
            SELECT LOWER(severity) AS severity_key, COUNT(*) AS count
            FROM analyses WHERE user_id = ?
            GROUP BY LOWER(severity)
            """, (user_id,)
        ).fetchall()

    items = [_row_to_summary(row) for row in rows]
    severity_counts = {
        row["severity_key"]: int(row["count"])
        for row in severity_rows
        if row["severity_key"]
    }
    avg_conf = (
        round(float(stats_row["average_confidence"]), 4)
        if stats_row and stats_row["average_confidence"] is not None
        else None
    )

    return {
        "items": items,
        "total": total,
        "limit": limit,
        "offset": offset,
        "has_more": (offset + len(items)) < total,
        "summary": {
            "total_analyses": int(stats_row["total_analyses"]) if stats_row else 0,
            "healthy_count": int(stats_row["healthy_count"]) if stats_row else 0,
            "diseased_count": int(stats_row["diseased_count"]) if stats_row else 0,
            "average_confidence": avg_conf,
            "severity_counts": severity_counts,
        },
    }


def get_analysis_by_id(analysis_id: str, user_id: str) -> dict[str, Any] | None:
    """Fetch a single analysis record by ID, or return None if missing."""
    with get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM analyses WHERE id = ? AND user_id = ?",
            (analysis_id, user_id),
        ).fetchone()

    if row is None:
        return None
    return _row_to_detail(row)
