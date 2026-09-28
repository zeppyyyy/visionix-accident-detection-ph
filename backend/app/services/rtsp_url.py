"""Pure helpers to build, parse and redact camera stream URLs (no I/O)."""
from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Optional
from urllib.parse import quote, unquote

DEFAULT_PORTS = {"rtsp": 554, "rtsps": 322, "http": 80, "https": 443}
_SCHEME_RE = re.compile(r"^([A-Za-z][A-Za-z0-9+.-]*)://")
_CRED_RE = re.compile(r"(?i)((?:rtsp|rtsps|http|https)://)[^/\s]*@")


@dataclass(frozen=True)
class ParsedStreamUrl:
    scheme: str
    host: str
    port: int
    username: Optional[str]
    password: Optional[str]
    path: str  # always starts with "/", may carry a ?query


def _bracket(host: str) -> str:
    return "[{}]".format(host) if ":" in host and not host.startswith("[") else host


def normalize_path(path: Optional[str]) -> str:
    path = (path or "").strip()
    if not path:
        return "/"
    base, sep, query = path.partition("?")
    if not base.startswith("/"):
        base = "/" + base
    base = re.sub(r"/{2,}", "/", base)
    return base + sep + query


def build_stream_url(
    scheme: str,
    host: str,
    port: Optional[int] = None,
    username: Optional[str] = None,
    password: Optional[str] = None,
    path: Optional[str] = "/",
) -> str:
    scheme = (scheme or "rtsp").lower()
    host = (host or "").strip()
    if not host:
        raise ValueError("Host is required")
    port = port or DEFAULT_PORTS.get(scheme, 554)
    userinfo = ""
    if username:
        userinfo = quote(username, safe="")
        if password:
            userinfo += ":" + quote(password, safe="")
        userinfo += "@"
    return "{}://{}{}:{}{}".format(scheme, userinfo, _bracket(host), port, normalize_path(path))


def _parse_hostport(hostport: str, scheme: str):
    host, port = hostport, None
    if hostport.startswith("["):
        end = hostport.find("]")
        if end == -1:
            raise ValueError("Invalid IPv6 address")
        host, tail = hostport[1:end], hostport[end + 1:]
        if tail:
            if not tail.startswith(":") or not tail[1:].isdigit():
                raise ValueError("Invalid port")
            port = int(tail[1:])
    elif hostport.count(":") == 1:
        h, _, p = hostport.partition(":")
        if not p.isdigit():
            raise ValueError("Invalid port")
        host, port = h, int(p)
    # more than one colon without brackets: treat as a bare IPv6 host, no port
    if not host:
        raise ValueError("Host is required")
    if port is not None and not (1 <= port <= 65535):
        raise ValueError("Port must be between 1 and 65535")
    return host, port or DEFAULT_PORTS.get(scheme, 554)


def parse_stream_url(url: str, default_scheme: str = "rtsp") -> ParsedStreamUrl:
    """Split a camera URL. The credentials end at the LAST '@' before the first '/',
    so an unencoded '@' in the password is tolerated. (A raw '/' in a password is not.)"""
    raw = (url or "").strip()
    if not raw:
        raise ValueError("URL is empty")
    m = _SCHEME_RE.match(raw)
    scheme = m.group(1).lower() if m else default_scheme.lower()
    rest = raw[m.end():] if m else raw

    slash = rest.find("/")
    authority = rest if slash == -1 else rest[:slash]
    path = "" if slash == -1 else rest[slash:]
    if "?" in authority and "@" not in authority.partition("?")[2]:
        authority, _, qs = authority.partition("?")
        path = "/?" + qs

    at = authority.rfind("@")
    userinfo, hostport = ("", authority) if at == -1 else (authority[:at], authority[at + 1:])
    user, sep, pw = userinfo.partition(":")
    username = unquote(user) if user else None
    password = unquote(pw) if sep and pw else None
    host, port = _parse_hostport(hostport, scheme)
    return ParsedStreamUrl(scheme, host, port, username, password, normalize_path(path))


def redact_url(text: Optional[str]) -> str:
    """Replace credentials in any URL(s) inside `text` with ***."""
    return _CRED_RE.sub(r"\1***@", text or "")


def strip_credentials(url: str) -> str:
    p = parse_stream_url(url)
    return build_stream_url(p.scheme, p.host, p.port, None, None, p.path)
