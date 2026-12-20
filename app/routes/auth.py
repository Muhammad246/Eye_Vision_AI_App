import hashlib
import os
import secrets
import sqlite3
import time
from collections import OrderedDict
from datetime import datetime, timezone
from threading import Lock, BoundedSemaphore
from app import settings
from typing import Annotated

from cryptography.exceptions import InvalidKey
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.kdf.argon2 import Argon2id
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from google.auth import crypt, jwt
from pydantic import BaseModel, ConfigDict, EmailStr, Field, SecretStr, field_validator

from app.services.database import get_connection

ACCESS_SECONDS = settings.number("ACCESS_SECONDS", 600, 1800)
SESSION_SECONDS = settings.number("SESSION_DAYS", 7, 30) * 86400
COOKIE = "eye_refresh"
PROFILE = "u.id, u.full_name, u.email, u.created_at, u.updated_at"
limits = OrderedDict()
lock = Lock()
hash_slots = BoundedSemaphore(settings.number("HASH_SLOTS", 2, 2))


def hash_password(password):
    return Argon2id(salt=secrets.token_bytes(16), length=32, iterations=3,
                    lanes=1, memory_cost=65536).derive_phc_encoded(password.encode())


def configure(app):
    pem = os.environ.get("EYE_JWT_PRIVATE_KEY", "").replace("\\n", "\n")
    if not pem:
        raise RuntimeError("Set EYE_JWT_PRIVATE_KEY to a private RSA PEM before startup.")
    key = serialization.load_pem_private_key(pem.encode(), password=None)
    if not isinstance(key, rsa.RSAPrivateKey) or key.key_size < 2048:
        raise RuntimeError("Expected an RSA signing key of at least 2048 bits")
    app.state.signer = crypt.RSASigner(key)
    app.state.public = key.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
    app.state.dummy = hash_password(secrets.token_urlsafe())
    app.state.secure = os.getenv("EYE_ENV") != "development"


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: SecretStr = Field(min_length=12, max_length=1024)

    @field_validator("email")
    @classmethod
    def normalize(cls, value):
        return value.lower()


class Registration(Credentials):
    full_name: str = Field(max_length=120)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value):
        if not value.strip():
            raise ValueError("Name required")
        return value.strip()


def guard(request: Request):
    if request.method != "POST":
        return
    origin = request.headers.get("origin")
    if request.headers.get("x-eye-request") != "1" or (
        origin and origin not in request.app.state.origins
    ):
        raise HTTPException(403, "Invalid request origin or missing request header.")
    ip = request.client.host if request.client else "unknown"
    action = request.scope["route"].path
    if action.endswith("/register"):
        throttle((ip, action), settings.REGISTER, 3600)
    elif action.endswith("/login"):
        throttle((ip, action), settings.LOGIN * 2, 900)
    else:
        throttle((ip, action), settings.REFRESH, 60)


def throttle(key, maximum, window):
    now = time.monotonic()
    with lock:
        start, count = limits.pop(key, (now, 0))
        if now - start >= window:
            start, count = now, 0
        limits[key] = (start, count + 1)
        if len(limits) > 4096:
            limits.popitem(last=False)
        if count >= maximum:
            retry = str(int(window - (now - start)) + 1)
            raise HTTPException(429, "Too many attempts. Please wait before retrying.",
                                headers={"Retry-After": retry})


def hash_slot():
    if not hash_slots.acquire(blocking=False):
        raise HTTPException(429, "Sign-in service busy.", headers={"Retry-After": "3"})
    try:
        yield
    finally:
        hash_slots.release()


router = APIRouter(prefix="/auth", dependencies=[Depends(guard)])


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current_user(request: Request):
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    unauthorized = HTTPException(401, "Please sign in again.", headers={"WWW-Authenticate": "Bearer"})
    if scheme.lower() != "bearer" or not token or len(token) > 4096:
        raise unauthorized
    try:
        if jwt.decode_header(token)["alg"] != "RS256":
            raise unauthorized
        data = jwt.decode(token, certs=request.app.state.public, audience="eye-web")
        if (data["iss"] != "eye-api" or data["purpose"] != "access"
                or data["exp"] <= time.time()):
            raise unauthorized
        args = (data["sub"], data["sid"], time.time())
    except Exception:
        raise unauthorized from None
    with get_connection() as db:
        row = db.execute(f"""SELECT {PROFILE} FROM users u JOIN sessions s ON u.id=s.user_id
            WHERE u.id=? AND s.id=? AND s.expires>? AND u.is_active=1""", args).fetchone()
    if not row:
        raise unauthorized
    return dict(row)


CurrentUser = Annotated[dict, Depends(current_user)]


@router.get("/me")
def me(user: CurrentUser):
    return user


@router.post("/register", status_code=201, dependencies=[Depends(hash_slot)])
def register(body: Registration):
    now = datetime.now(timezone.utc).isoformat()
    user = dict(id=secrets.token_hex(16), full_name=body.full_name, email=body.email,
                created_at=now, updated_at=now)
    password_hash = hash_password(body.password.get_secret_value())
    with get_connection() as db:
        try:
            db.execute("""INSERT INTO users(id,full_name,email,created_at,updated_at,password_hash)
                VALUES (?,?,?,?,?,?)""", (*user.values(), password_hash))
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Unable to register with these details. Try signing in.") from None
    return user


def issue(request, response, user, sid, token, expires):
    now = int(time.time())
    access = jwt.encode(request.app.state.signer, {
        "iss": "eye-api", "aud": "eye-web", "purpose": "access", "sub": user["id"],
        "sid": sid, "iat": now, "exp": now + ACCESS_SECONDS, "jti": secrets.token_hex(16)
    }).decode()
    response.set_cookie(COOKIE, token, max_age=expires-now, path="/auth",
                        secure=request.app.state.secure, httponly=True, samesite="strict")
    return {"access_token": access, "token_type": "bearer", "user": user}


def cookie_digest(request):
    return digest(request.cookies.get(COOKIE, ""))


@router.post("/login", dependencies=[Depends(hash_slot)])
def login(body: Credentials, request: Request, response: Response):
    key = ("account", digest(body.email))
    throttle(key, settings.LOGIN, 900)
    with get_connection() as db:
        row = db.execute(f"SELECT {PROFILE}, password_hash, is_active FROM users u WHERE email=?",
                         (body.email,)).fetchone()
        try:
            Argon2id.verify_phc_encoded(body.password.get_secret_value().encode(),
                                        row["password_hash"] if row else request.app.state.dummy)
        except InvalidKey:
            raise HTTPException(401, "Invalid email or password.") from None
        if not row or not row["is_active"]:
            raise HTTPException(401, "Invalid email or password.")
        with lock:
            limits.pop(key, None)
        user = dict(row)
        del user["password_hash"], user["is_active"]
        token, sid = secrets.token_urlsafe(48), secrets.token_hex(16)
        expires = int(time.time()) + SESSION_SECONDS
        db.execute("DELETE FROM sessions WHERE expires<=? OR digest=?", (time.time(), cookie_digest(request)))
        db.execute("INSERT INTO sessions(id,user_id,digest,expires) VALUES (?,?,?,?)",
                   (sid, user["id"], digest(token), expires))
        return issue(request, response, user, sid, token, expires)


@router.post("/refresh")
def refresh(request: Request, response: Response):
    token = secrets.token_urlsafe(48)
    with get_connection() as db:
        session = db.execute("""UPDATE sessions SET digest=? WHERE digest=? AND expires>?
            AND user_id IN (SELECT id FROM users WHERE is_active=1)
            RETURNING id,user_id,expires""", (digest(token), cookie_digest(request), time.time())).fetchone()
        if not session:
            raise HTTPException(401, "Session expired. Please sign in again.")
        user = db.execute(f"SELECT {PROFILE} FROM users u WHERE id=?", (session["user_id"],)).fetchone()
        return issue(request, response, dict(user), session["id"], token, session["expires"])


@router.post("/logout")
def logout(request: Request, response: Response):
    with get_connection() as db:
        db.execute("DELETE FROM sessions WHERE digest=?", (cookie_digest(request),))
    response.delete_cookie(COOKIE, path="/auth", secure=request.app.state.secure,
                           httponly=True, samesite="strict")
    return {"ok": True}
