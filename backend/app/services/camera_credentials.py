"""Encrypt/decrypt camera passwords (Fernet) and assemble the runtime stream URL."""
from __future__ import annotations

import os
from pathlib import Path
from typing import Optional, Tuple

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings
from .rtsp_url import build_stream_url, parse_stream_url

KEY_FILE = Path(__file__).parents[2] / ".camera_key"   # backend/.camera_key (git-ignored, dev fallback)


class CredentialError(Exception):
    pass


def _key(key: Optional[bytes] = None) -> bytes:
    if key:
        return key
    if settings.CAMERA_SECRET_KEY:
        return settings.CAMERA_SECRET_KEY.encode()
    if KEY_FILE.exists():
        return KEY_FILE.read_bytes().strip()
    new = Fernet.generate_key()
    KEY_FILE.write_bytes(new)
    try:
        os.chmod(KEY_FILE, 0o600)
    except OSError:
        pass
    return new


def encrypt(plain: str, key: Optional[bytes] = None) -> str:
    return Fernet(_key(key)).encrypt(plain.encode("utf-8")).decode("ascii")


def decrypt(token: str, key: Optional[bytes] = None) -> str:
    try:
        return Fernet(_key(key)).decrypt(token.encode("ascii")).decode("utf-8")
    except (InvalidToken, ValueError, TypeError) as exc:
        raise CredentialError("Stored camera password cannot be decrypted (wrong or missing key)") from exc


def camera_stream_url(camera, key: Optional[bytes] = None) -> str:
    """Full authenticated URL for the stream reader ONLY — never log, store or return it."""
    p = parse_stream_url(camera.stream_url)
    username = getattr(camera, "username", None)
    if not username:
        return build_stream_url(p.scheme, p.host, p.port, None, None, p.path)
    token = getattr(camera, "password_enc", None)
    password = decrypt(token, key) if token else None
    return build_stream_url(p.scheme, p.host, p.port, username, password, p.path)


def split_legacy_credentials(url: str) -> Tuple[str, Optional[str], Optional[str]]:
    """Split a legacy URL with embedded credentials into (clean_url, username, password)."""
    try:
        p = parse_stream_url(url)
    except ValueError:
        return url, None, None
    if not p.username:
        return url, None, None
    return build_stream_url(p.scheme, p.host, p.port, None, None, p.path), p.username, p.password
