"""Durable UTC reservations and single-process concurrency control."""
from collections import Counter
from contextvars import ContextVar
from contextlib import contextmanager
from datetime import datetime, timezone
from threading import Lock
import time

from fastapi import HTTPException

from app import settings
from app.services.database import get_connection

timings = ContextVar("timings", default=None)


def provider_time(started):
    durations = timings.get()
    if durations is not None:
        durations.append(round(1000 * (time.monotonic() - started)))


_active = Counter()
_lock = Lock()


def limited(reason, seconds):
    raise HTTPException(429, reason, headers={"Retry-After": str(max(1, int(seconds)))})


@contextmanager
def slot(owner):
    with _lock:
        if _active[owner] >= settings.PER_USER or _active.total() >= settings.GLOBAL:
            limited("Analysis already running or server busy. Try again shortly.", 10)
        _active[owner] += 1
    try:
        yield
    finally:
        with _lock:
            _active[owner] -= 1
            if not _active[owner]:
                del _active[owner]


def reserve(owner, count, fingerprint):
    with get_connection() as db:
        db.execute("BEGIN IMMEDIATE")
        now = int(time.time())
        day = datetime.fromtimestamp(now, timezone.utc).date().isoformat()
        db.execute("DELETE FROM submissions WHERE expires<=?", (now,))
        previous = db.execute("SELECT expires FROM submissions WHERE owner=? AND fingerprint=?",
                              (owner, fingerprint)).fetchone()
        if previous:
            limited("Duplicate submission. Check your history before retrying.", previous[0]-now)
        for key, maximum, label in ((owner, settings.DAILY, "Personal"), ("*", settings.BUDGET, "Service")):
            db.execute("INSERT OR IGNORE INTO usage_day(day,owner) VALUES (?,?)", (day,key))
            changed = db.execute("""UPDATE usage_day SET images=images+?
                WHERE day=? AND owner=? AND images+?<=?""", (count,day,key,count,maximum))
            if not changed.rowcount:
                limited(f"{label} daily limit reached. Resets at midnight UTC.", 86400-now%86400)
        db.execute("INSERT INTO submissions VALUES (?,?,?)", (owner, fingerprint, now+settings.DEADLINE+60))
    return day


def record_attempt(owner, day):
    with get_connection() as db:
        db.execute("BEGIN IMMEDIATE")
        if day != datetime.now(timezone.utc).date().isoformat():
            limited("UTC day changed. Check history before resubmitting.", 1)
        for key in (owner, "*"):
            changed = db.execute("""UPDATE usage_day SET attempts=attempts+1
                WHERE day=? AND owner=? AND attempts<images""", (day,key))
            if not changed.rowcount:
                limited("Provider reservation exhausted.", 60)
