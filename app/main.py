import os
import sys
import re
from ipaddress import ip_address
from fastapi.staticfiles import StaticFiles
import json
import logging
import sqlite3
import time
import uuid
from datetime import datetime, timezone
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.concurrency import run_in_threadpool
from contextlib import asynccontextmanager
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse

APP_DIR = Path(__file__).resolve().parent
if os.getenv("EYE_ENV") != "production":
    load_dotenv(APP_DIR / ".env")
    load_dotenv(APP_DIR.parent / ".env")

# Support main:app launched inside app/ too.
if not __package__:
    sys.path.insert(0, str(APP_DIR.parent))

from app import settings
from app.services import usage
from app.routes import auth
from app.routes.analyse import router as analyse_router
from app.routes.analyses import router as analyses_router
from app.services.database import UPLOADS_DIR, init_db, get_connection


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings.validate(allowed_origins, hosts)
    auth.configure(app)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True, mode=0o700)
    init_db()
    yield



logger = logging.getLogger("uvicorn.error")
docs = os.getenv("EYE_DOCS", "1" if os.getenv("EYE_ENV") == "development" else "0") == "1"

app = FastAPI(
    lifespan=lifespan,
    openapi_url="/openapi.json" if docs else None,
    swagger_ui_parameters={"validatorUrl": None},
    title="Eye Vision API",
    description="AI-powered crop disease detection using Gemini Vision. Upload plant photos, get disease diagnosis and treatment plans.",
    version="1.0.0"
)

default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

cors_origins_env = os.getenv("CORS_ORIGINS")
allowed_origins = (
    [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]
    if cors_origins_env
    else default_origins
)

hosts = [h.strip() for h in os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1,testserver").split(",")]
app.state.origins = set(allowed_origins)
app.include_router(auth.router)


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, exc: RequestValidationError):
    # Never echo raw credentials or request bodies.
    return JSONResponse({"detail": "Invalid input. Check the required fields and their lengths."}, 422)


def error(status, message, headers=None):
    return JSONResponse({"detail": message}, status, headers=headers)


single_service = os.getenv("EYE_SINGLE_SERVICE") == "1"
dist = APP_DIR.parent / "frontend/dist"


async def dispatch(request, call_next):
    path = request.scope["path"]
    if single_service:
        host = request.url.hostname
        if host not in hosts:
            return error(400, "Invalid host.")
        if host == "healthcheck.railway.app":
            if request.method != "GET" or path not in {"/health/ready", "/health/live"}:
                return error(400, "Invalid probe.")
            return await call_next(request)
        # Only Railway public HTTP ingress. Never trust client-supplied X-Forwarded-For.
        if request.headers.getlist("x-forwarded-proto") == ["https"]:
            request.scope["scheme"] = "https"
        ips = request.headers.getlist("x-real-ip")
        if len(ips) != 1:
            return error(400, "Missing proxy address.")
        try:
            request.scope["client"] = (str(ip_address(ips[0])), 0)
        except ValueError:
            return error(400, "Invalid proxy address.")
    if request.app.state.secure and request.scope["scheme"] != "https":
        return error(400, "HTTPS required.")
    if (single_service and request.method == "GET"
            and "text/html" in request.headers.get("accept", "")
            and request.headers.get("sec-fetch-mode", "navigate") == "navigate"
            and "authorization" not in request.headers
            and re.fullmatch(r"/(?:(?:login|register|analyse|batch|history|analyses/[a-f0-9]{32})/?)?", path)):
        return FileResponse(dist / "index.html")
    if request.method == "POST":
        size = request.headers.get("content-length", "")
        if not size.isdecimal() or len(size) > 12 or "transfer-encoding" in request.headers:
            return error(411, "A fixed request length is required.")
        maximum = 16384
        if path.startswith("/analyse/") or path == "/analyse":
            maximum = (settings.BATCH_BYTES if path.rstrip("/").endswith("/batch")
                       else settings.FILE_BYTES) + 65536
            # Authenticate before FastAPI spools multipart files.
            await run_in_threadpool(auth.current_user, request)
        if int(size) > maximum:
            return error(413, "Request exceeds the upload limit.")
    return await call_next(request)


@app.middleware("http")
async def private_cache(request: Request, call_next):
    rid = uuid.uuid4().hex
    start = time.monotonic()
    durations = []
    token = usage.timings.set(durations)
    try:
        response = await dispatch(request, call_next)
    except HTTPException as exc:
        response = error(exc.status_code, exc.detail, exc.headers)
    except sqlite3.Error:
        response = error(503, "Database unavailable. Retry shortly.", {"Retry-After": "3"})
    except Exception:
        response = error(500, "Request failed. Please retry later.")
    finally:
        usage.timings.reset(token)
    response.headers.update({
        "X-Request-ID": rid, "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
        "X-Frame-Options": "DENY", "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'none'",
    })
    if request.app.state.secure:
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
    logger.info(json.dumps({
        "time": datetime.now(timezone.utc).isoformat(), "id": rid,
        "route": getattr(request.scope.get("route"), "path", "unmatched"),
        "status": response.status_code, "duration_ms": round(1000*(time.monotonic()-start)),
        "provider_ms": durations, "limited": response.status_code == 429,
    }))
    return response


app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts, www_redirect=False)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization", "X-Eye-Request"],
    expose_headers=["Retry-After", "X-Request-ID"],
)

@app.get("/health/live")
def live():
    return {"status": "live"}


@app.get("/health/ready")
def ready():
    try:
        with get_connection() as db:
            db.execute("SELECT user_id FROM analyses LIMIT 0")
            db.execute("SELECT attempts FROM usage_day LIMIT 0")
        if not UPLOADS_DIR.is_dir() or not os.access(UPLOADS_DIR, os.W_OK):
            raise OSError
    except (sqlite3.Error, OSError):
        return error(503, "Local storage unavailable.")
    return {"status": "ready"}


@app.get("/uploads/{filename}")
def image(filename: str, user: auth.CurrentUser):
    with get_connection() as db:
        row = db.execute("SELECT content_type FROM analyses WHERE user_id=? AND stored_filename=?",
                         (user["id"], filename)).fetchone()
    if not row:
        raise HTTPException(404, "Image unavailable.")
    path = (UPLOADS_DIR / filename).resolve()
    if path.parent != UPLOADS_DIR.resolve() or not path.is_file():
        raise HTTPException(404, "Image unavailable.")
    return FileResponse(path, media_type=row["content_type"])



@app.get("/")
async def root():
    return {
        "app": "eye-vision",
        "version": "1.0.0",
        "endpoints": {
            "POST /analyse": "Upload an image for disease detection",
            "POST /analyse/batch": "Upload multiple images for batch disease detection",
            "GET /analyses": "Retrieve a list of all analyses performed",
            "GET /analyses/{analysis_id}": "Retrieve details of a specific analysis by ID"
        }
    }

app.include_router(analyse_router)
app.include_router(analyses_router)

if single_service:
    app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

    @app.get("/eye-vision.svg", include_in_schema=False)
    def favicon():
        return FileResponse(dist / "eye-vision.svg")