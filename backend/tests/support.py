"""Build a minimal FastAPI app around the devices router with a temp SQLite DB and stubbed pipeline.

NOTE ON TRANSPORT: the brief's version of this file used
`fastapi.testclient.TestClient(app)`. In this venv that raises
`TypeError: __init__() got an unexpected keyword argument 'app'` at
construction time — starlette's TestClient (fastapi 0.104.1) still calls
`httpx.Client(app=..., ...)`, a kwarg httpx removed in 0.28.1 (the version
installed here). This is exactly the TestClient/httpx incompatibility the
task instructions warned about, so per those instructions this file builds
requests directly on `httpx.ASGITransport` instead of trying to make
TestClient work. `httpx.ASGITransport` only implements the async request
path (`handle_async_request`, no sync `handle_request`), so `SyncClient`
below drives it through a fresh `httpx.AsyncClient` per call via
`asyncio.run(...)`, exposing the same `.get/.post/.delete(...) -> response`
surface the tests use (`.status_code`, `.json()`, `.text`).

NOTE ON RE-IMPORT: the brief's version reset per-test state with
`sys.modules.pop("app.api.v1.devices", None)` followed by
`from app.api.v1 import devices as devices_module`. That does NOT force a
fresh execution of devices.py on the 2nd+ call: `app/api/v1/__init__.py`
does `from app.api.v1.devices import router as devices_router`, which caches
a `devices` attribute directly on the `app.api.v1` package object. Python's
`from package import name` machinery checks `hasattr(package, name)` first
and, when the package is already in `sys.modules` (true after the first
`build_client()` call), returns that cached attribute WITHOUT consulting
`sys.modules["app.api.v1.devices"]` at all — so popping the leaf module is a
no-op and every test after the first silently reuses the very first test's
module object (and therefore its detection_manager stub), while getting its
own fresh SQLite DB. This was invisible in most assertions but broke
`test_delete_stops_pipeline`, which checks its own manager's `.stopped`
list. Fixed by using `importlib.reload()` on the already-imported module
instead: reload re-executes the module's top-level code (rebinding
`detection_manager` to the current stub) in place on the SAME module
object, so the parent package's cached attribute is automatically current
too — no attribute-caching pitfall.
"""
import asyncio
import importlib
import sys
import types
from unittest import mock

import httpx
from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool


class StubManager:
    def __init__(self):
        self.started, self.stopped, self.subscribed = [], [], []

    def start(self, camera_id, url, zone_name=""):
        self.started.append((camera_id, url, zone_name))

    def stop(self, camera_id):
        self.stopped.append(camera_id)

    def subscribe_frames(self, camera_id, width=None):
        import asyncio as _asyncio
        self.subscribed.append((camera_id, width))
        return _asyncio.Queue()

    def unsubscribe_frames(self, camera_id, q):
        pass


class SyncClient:
    """Minimal sync-looking wrapper around httpx.AsyncClient + ASGITransport."""

    def __init__(self, app, base_url="http://testserver"):
        self._app = app
        self._base_url = base_url

    async def _request(self, method, url, **kwargs):
        transport = httpx.ASGITransport(app=self._app)
        async with httpx.AsyncClient(transport=transport, base_url=self._base_url) as ac:
            return await ac.request(method, url, **kwargs)

    def _run(self, method, url, **kwargs):
        return asyncio.run(self._request(method, url, **kwargs))

    def get(self, url, **kwargs):
        return self._run("GET", url, **kwargs)

    def post(self, url, **kwargs):
        return self._run("POST", url, **kwargs)

    def delete(self, url, **kwargs):
        return self._run("DELETE", url, **kwargs)


def build_client():
    """Returns (client, manager, SessionFactory, devices_module). Stubs the heavy detection_manager module."""
    manager = StubManager()
    stub_mod = types.ModuleType("app.services.detection.detection_manager")
    stub_mod.detection_manager = manager
    sys.modules["app.services.detection.detection_manager"] = stub_mod

    if "app.api.v1.devices" in sys.modules:
        devices_module = importlib.reload(sys.modules["app.api.v1.devices"])
    else:
        devices_module = importlib.import_module("app.api.v1.devices")
    from app.db.session import Base, get_db
    import app.models.device  # noqa: F401  (register tables)

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

    def override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    from app.api.deps import get_current_user
    from app.models.auth import ROLE_ADMIN, STATUS_ACTIVE, User

    fake_admin = User(id=1, email="admin@test.local", password_hash="x", role=ROLE_ADMIN, status=STATUS_ACTIVE)

    app = FastAPI()
    app.include_router(devices_module.router, prefix="/api/v1")
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: fake_admin
    return SyncClient(app), manager, Session, devices_module
