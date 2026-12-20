"""Bounded decoding and normalization before storage or external processing."""
from pathlib import Path
import struct
import warnings

from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps

from app import settings

FORMATS = {"image/jpeg": ("JPEG", b"\xff\xd8\xff"), "image/png": ("PNG", b"\x89PNG\r\n\x1a\n")}


def normalize(upload: UploadFile, target: Path):
    if upload.content_type not in FORMATS:
        raise HTTPException(415, "Choose a JPEG or PNG image.")
    fmt, signature = FORMATS[upload.content_type]
    stream = upload.file
    stream.seek(0)
    if stream.read(len(signature)) != signature:
        raise HTTPException(400, "Image does not match its declared format.")
    stream.seek(0)
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(stream, formats=[fmt]) as probe:
                if max(probe.size) > settings.DIMENSION or probe.width * probe.height > settings.PIXELS:
                    raise HTTPException(413, "Image dimensions exceed the permitted size.")
                if getattr(probe, "is_animated", False):
                    raise HTTPException(415, "Please use a still image.")
                probe.verify()
            stream.seek(0)
            with Image.open(stream, formats=[fmt]) as image:
                image.load()
                ImageOps.exif_transpose(image, in_place=True)
                image.thumbnail((2048, 2048), Image.Resampling.LANCZOS)
                mode = "RGBA" if fmt == "PNG" and image.has_transparency_data else "RGB"
                with image.convert(mode) as clean:
                    clean.info.clear()
                    with target.open("xb") as output:
                        clean.save(output, format=fmt, quality=93)
    except (Image.DecompressionBombWarning, Image.DecompressionBombError):
        raise HTTPException(413, "Image dimensions exceed the permitted size.") from None
    except (ValueError, SyntaxError, struct.error, OSError, EOFError, OverflowError) as exc:
        if isinstance(exc, OSError) and exc.errno:
            raise HTTPException(503, "Image storage unavailable.") from None
        raise HTTPException(400, "Image is corrupt or unreadable.") from None
    if target.stat().st_size > settings.FILE_BYTES:
        raise HTTPException(413, "Normalized image exceeds the file limit.")


def display_name(name, mime):
    base = (name or "crop").replace("\\", "/").split("/")[-1].rsplit(".", 1)[0]
    safe = "".join(ch for ch in base if ch.isalnum() or ch in " -_").strip()[:100]
    return (safe or "crop") + (".png" if mime == "image/png" else ".jpg")
