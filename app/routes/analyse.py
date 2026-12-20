import asyncio
import shutil
from hashlib import sha256, file_digest
from pathlib import Path
from tempfile import TemporaryDirectory
import time
import uuid

from fastapi import APIRouter, UploadFile, File, HTTPException
from starlette.concurrency import run_in_threadpool

from app import settings
from app.routes.auth import CurrentUser, throttle
from app.services import usage
from app.services.database import UPLOADS_DIR, save_analysis, get_connection
from app.services.image import normalize, display_name
from app.services.vision import analyse_image as vision_analyse_image

router = APIRouter(prefix="/analyse", tags=["Analyse"])


def prepare(files, directory):
    if settings.STORAGE_BYTES:
        # Under the single analysis slot. Reserve staging space and SQLite headroom.
        root = UPLOADS_DIR.parent
        needed = len(files) * settings.FILE_BYTES + 20 * settings.MIB
        try:
            used = sum(p.stat().st_size for p in root.rglob("*") if p.is_file())
            if used + needed > settings.STORAGE_BYTES or shutil.disk_usage(root).free < needed:
                raise HTTPException(507, "Private storage limit reached. Contact the operator.")
        except OSError:
            raise HTTPException(503, "Private storage unavailable.") from None
    paths, digests = [], []
    for upload in files:
        suffix = ".png" if upload.content_type == "image/png" else ".jpg"
        path = Path(directory) / (uuid.uuid4().hex + suffix)
        normalize(upload, path)
        with path.open("rb") as stream:
            digests.append(file_digest(stream, "sha256").digest())
        paths.append(path)
    return paths, sha256(b"".join(sorted(digests))).hexdigest()


def persist(upload, path, owner, batch_id, result):
    destination = UPLOADS_DIR / path.name
    path.rename(destination)
    try:
        saved = save_analysis(
            user_id=owner, filename=display_name(upload.filename, upload.content_type),
            stored_filename=path.name, content_type=upload.content_type,
            result=result, batch_id=batch_id,
        )
    except Exception:
        destination.unlink(missing_ok=True)
        raise
    return {"analysis_id": saved["id"], **{key: saved[key] for key in
            ("filename", "image_url", "result", "content_type", "created_at")}}


async def process(files, owner, batch_id=None):
    throttle(("analysis", owner), settings.SUBMIT, 60)
    if not files or len(files) > settings.BATCH_SIZE:
        raise HTTPException(413, f"Choose 1 to {settings.BATCH_SIZE} images.")
    if any(not file.size for file in files):
        raise HTTPException(400, "Empty image.")
    if any(file.size > settings.FILE_BYTES for file in files):
        raise HTTPException(413, "An image exceeds the file size limit.")
    if batch_id and sum(file.size for file in files) > settings.BATCH_BYTES:
        raise HTTPException(413, "Combined upload exceeds the batch size limit.")

    results = []
    day = None
    with usage.slot(owner), TemporaryDirectory(dir=UPLOADS_DIR, prefix=".pending-") as directory:
        try:
            async with asyncio.timeout(settings.DEADLINE):
                paths, fingerprint = await run_in_threadpool(prepare, files, directory)
                day = await run_in_threadpool(usage.reserve, owner, len(paths), fingerprint)
                for upload, path in zip(files, paths):
                    await run_in_threadpool(usage.record_attempt, owner, day)
                    started = time.monotonic()
                    try:
                        async with asyncio.timeout(settings.TIMEOUT):
                            result = await vision_analyse_image(str(path), upload.content_type)
                    finally:
                        usage.provider_time(started)
                    results.append(await run_in_threadpool(persist, upload, path, owner, batch_id, result))
        except TimeoutError:
            raise HTTPException(504, "Analysis timed out. Check history before retrying.") from None
        except HTTPException as exc:
            if results:
                exc.detail += f" {len(results)} completed. Review history before resubmitting."
            raise
        finally:
            if day:
                await run_in_threadpool(finish, owner, fingerprint)
    return results


def finish(owner, fingerprint):
    # A crash leaves a bounded cooldown instead of a permanent lock.
    with get_connection() as db:
        db.execute("UPDATE submissions SET expires=? WHERE owner=? AND fingerprint=?",
                   (int(time.time()) + 60, owner, fingerprint))


@router.post("/batch")
async def analyse_images(user: CurrentUser, files: list[UploadFile] = File(...)):
    batch_id = uuid.uuid4().hex
    results = await process(files, user["id"], batch_id)
    return {"batch_id": batch_id, "message": "Batch image processing completed.", "results": results}


@router.post("/")
async def analyse_image(user: CurrentUser, file: UploadFile = File(...)):
    saved, = await process([file], user["id"])
    return {**saved, "message": "Image received and processed for disease detection."}
