from __future__ import annotations

import hashlib
import logging
import uuid
from dataclasses import dataclass
from pathlib import Path

from fastapi import UploadFile

from app.core.config import settings
from app.core.exceptions import AppException

logger = logging.getLogger(__name__)

ALLOWED_FILES = {
    ".pdf": ("application/pdf", lambda data: data.startswith(b"%PDF-")),
    ".jpg": ("image/jpeg", lambda data: data.startswith(b"\xff\xd8\xff")),
    ".jpeg": ("image/jpeg", lambda data: data.startswith(b"\xff\xd8\xff")),
    ".png": ("image/png", lambda data: data.startswith(b"\x89PNG\r\n\x1a\n")),
}


@dataclass(frozen=True)
class StoredFile:
    original_filename: str
    stored_filename: str
    storage_path: str
    content_type: str
    file_size: int
    sha256: str


class LocalStorage:
    def __init__(self, root: Path, max_size_mb: int) -> None:
        self.root = root.resolve()
        self.max_size_bytes = max_size_mb * 1024 * 1024

    async def save_upload(self, contract_id: int, upload: UploadFile) -> StoredFile:
        original = upload.filename or ""
        if not original or Path(original).name != original or "/" in original or "\\" in original:
            raise AppException(
                status_code=422,
                code="FILE_TYPE_NOT_ALLOWED",
                message="文件名无效",
            )

        extension = Path(original).suffix.lower()
        allowed = ALLOWED_FILES.get(extension)
        if allowed is None or upload.content_type != allowed[0]:
            raise AppException(
                status_code=422,
                code="FILE_TYPE_NOT_ALLOWED",
                message="仅支持PDF、JPG、JPEG和PNG文件",
            )

        content = await upload.read(self.max_size_bytes + 1)
        if len(content) > self.max_size_bytes:
            raise AppException(
                status_code=413,
                code="FILE_TOO_LARGE",
                message="文件超过允许的大小限制",
            )
        if not content or not allowed[1](content):
            raise AppException(
                status_code=422,
                code="FILE_TYPE_NOT_ALLOWED",
                message="文件内容与声明类型不匹配",
            )

        stored_filename = f"{uuid.uuid4().hex}{extension}"
        relative = Path("contracts") / str(contract_id) / stored_filename
        target = self.resolve(relative.as_posix(), require_exists=False)
        target.parent.mkdir(parents=True, exist_ok=True)
        temporary = target.with_suffix(target.suffix + ".tmp")
        try:
            temporary.write_bytes(content)
            temporary.replace(target)
        except OSError as exc:
            temporary.unlink(missing_ok=True)
            logger.exception("Failed to store contract attachment")
            raise AppException(
                status_code=500,
                code="FILE_STORAGE_ERROR",
                message="附件保存失败",
            ) from exc

        return StoredFile(
            original_filename=original,
            stored_filename=stored_filename,
            storage_path=relative.as_posix(),
            content_type=allowed[0],
            file_size=len(content),
            sha256=hashlib.sha256(content).hexdigest(),
        )

    def resolve(self, relative_path: str, *, require_exists: bool = True) -> Path:
        target = (self.root / relative_path).resolve()
        if not target.is_relative_to(self.root):
            raise AppException(
                status_code=404,
                code="ATTACHMENT_NOT_FOUND",
                message="附件不存在",
            )
        if require_exists and not target.is_file():
            logger.error("Attachment record exists but file is missing")
            raise AppException(
                status_code=404,
                code="ATTACHMENT_NOT_FOUND",
                message="附件文件不存在",
            )
        return target

    def delete(self, relative_path: str) -> None:
        target = self.resolve(relative_path)
        try:
            target.unlink()
        except OSError as exc:
            logger.exception("Failed to delete contract attachment")
            raise AppException(
                status_code=500,
                code="FILE_DELETE_ERROR",
                message="附件文件删除失败",
            ) from exc


def get_storage() -> LocalStorage:
    return LocalStorage(settings.upload_dir, settings.max_upload_size_mb)
