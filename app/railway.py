"""Single-service Railway entry point. Run only after volume attachment."""
import os
from pathlib import Path
import uvicorn


def configure(root=Path("/data")):
    env = os.environ
    if env.get("EYE_ENV") != "production":
        raise RuntimeError("Railway requires EYE_ENV=production")
    if (env.get("RAILWAY_VOLUME_MOUNT_PATH") != str(root)
            or not root.is_dir() or not root.is_mount() or root.is_symlink()):
        raise RuntimeError("Missing persistent Railway volume at /data")
    for name, path in (("DATABASE_PATH", root / "eye_vision.db"),
                       ("UPLOADS_DIR", root / "uploads")):
        if env.setdefault(name, str(path)) != str(path) or path.is_symlink():
            raise RuntimeError(f"Invalid persistent {name}")
    if not (Path(__file__).resolve().parents[1] / "frontend/dist/index.html").is_file():
        raise RuntimeError("Missing frontend build")
    for key, value in dict(DAILY_IMAGES=5, BATCH_SIZE=3, USER_ANALYSES=1,
                           GLOBAL_ANALYSES=1, IMAGE_MB=5, BATCH_MB=15,
                           IMAGE_PIXELS=12000000, DAILY_PROVIDER_CALLS=20,
                           STORAGE_MB=400, HASH_SLOTS=1).items():
        env.setdefault(key, str(value))
    env["EYE_SINGLE_SERVICE"] = "1"
    os.umask(0o077)


if __name__ == "__main__":
    configure()
    uvicorn.run("app.main:app", host="0.0.0.0", port=int(os.environ["PORT"]),
                workers=1, proxy_headers=False, access_log=False,
                log_level=os.getenv("LOG_LEVEL", "info"), timeout_graceful_shutdown=330)
