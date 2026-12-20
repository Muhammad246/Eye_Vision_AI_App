"""Runtime limits, loaded after dotenv in app.main."""
import os
from pathlib import Path
from urllib.parse import urlsplit


def number(name, default, maximum=1000000):
    raw = os.getenv(name, str(default))
    if not raw.isdecimal() or len(raw) > 9 or not 1 <= int(raw) <= maximum:
        raise RuntimeError(f"Invalid {name}")
    return int(raw)


MIB = 1024 * 1024
STORAGE_BYTES = number("STORAGE_MB", 400, 400) * MIB if os.getenv("EYE_SINGLE_SERVICE") == "1" else 0
FILE_BYTES = number("IMAGE_MB", 15, 30) * MIB
BATCH_BYTES = number("BATCH_MB", 50, 150) * MIB
BATCH_SIZE = number("BATCH_SIZE", 5, 20)
PIXELS = number("IMAGE_PIXELS", 25000000, 40000000)
DIMENSION = number("IMAGE_EDGE", 10000, 20000)
DAILY = number("DAILY_IMAGES", 20)
BUDGET = number("DAILY_PROVIDER_CALLS", 200)
GLOBAL = number("GLOBAL_ANALYSES", 3, 10)
PER_USER = number("USER_ANALYSES", 1, GLOBAL)
TIMEOUT = number("PROVIDER_SECONDS", 60, 180)
DEADLINE = number("BATCH_SECONDS", 300, 900)
LOGIN = number("LOGIN_LIMIT", 5)
REGISTER = number("REGISTER_LIMIT", 5)
REFRESH = number("REFRESH_LIMIT", 30)
SUBMIT = number("SUBMIT_LIMIT", 30)
BUSY_MS = number("SQLITE_BUSY_MS", 3000, 10000)


def validate(origins, hosts):
    mode = os.getenv("EYE_ENV", "production")
    if mode not in {"development", "testing", "production"}:
        raise RuntimeError("Unknown EYE_ENV")
    if not origins or not hosts or any("*" in s for s in origins + hosts):
        raise RuntimeError("Explicit origins and hosts are required")
    if mode != "production":
        return
    for name in ("GEMINI_API_KEY", "GEMINI_MODEL", "DATABASE_PATH", "UPLOADS_DIR",
                 "EYE_JWT_PRIVATE_KEY", "CORS_ORIGINS", "ALLOWED_HOSTS"):
        value = os.getenv(name, "").strip()
        if not value or (name.startswith(("GEMINI_", "EYE_")) and
                         value.lower().startswith(("replace", "your-", "changeme", "example", "<"))):
            raise RuntimeError(f"Configure {name} for production")
    for name in ("DATABASE_PATH", "UPLOADS_DIR"):
        if not Path(os.environ[name]).is_absolute():
            raise RuntimeError(f"Use an absolute {name}")
    for origin in origins:
        parsed = urlsplit(origin)
        if (parsed.scheme != "https" or not parsed.hostname or parsed.username
                or parsed.path or parsed.query or parsed.fragment):
            raise RuntimeError("Production origins must be explicit HTTPS origins")
    if any(not host or "/" in host or ":" in host for host in hosts):
        raise RuntimeError("Use hostnames without ports in ALLOWED_HOSTS")
