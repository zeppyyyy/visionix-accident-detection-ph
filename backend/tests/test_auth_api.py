import asyncio
import re
import unittest
from unittest import mock

import httpx
from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1 import auth as auth_module
from app.api.v1 import router as api_v1_router
from app.db.session import Base, get_db
from app.models import auth as auth_models  # noqa: F401 — registers tables
from app.models import device as _device_models  # noqa: F401 — registers tables
from app.models.auth import User


class _Harness:
    def __init__(self) -> None:
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(engine)
        self.Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
        self.sent: list[tuple[str, str]] = []

        def override():
            db = self.Session()
            try:
                yield db
            finally:
                db.close()

        app = FastAPI()
        app.include_router(api_v1_router)
        app.dependency_overrides[get_db] = override
        self.app = app

    def request(self, method: str, path: str, cookies=None, json=None):
        async def go():
            transport = httpx.ASGITransport(app=self.app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test", cookies=cookies or {}) as c:
                return await c.request(method, path, json=json)
        return asyncio.run(go())

    def token_from_last_email(self) -> str:
        link = self.sent[-1][1]
        return re.search(r"token=([^&\s]+)", link).group(1)

    def make_admin_active(self, email: str) -> None:
        db = self.Session()
        db.query(User).filter(User.email == email).update({"status": auth_models.STATUS_ACTIVE, "role": auth_models.ROLE_ADMIN})
        db.commit()
        db.close()

    def signup_and_confirm(self, email: str, role: str, password: str = "correct-horse") -> None:
        r = self.request("POST", "/api/v1/auth/signup", json={"email": email, "password": password, "role": role})
        assert r.status_code == 201, r.text
        r = self.request("GET", f"/api/v1/auth/confirm?token={self.token_from_last_email()}")
        assert r.status_code == 200, r.text

    def login(self, email: str, password: str = "correct-horse"):
        return self.request("POST", "/api/v1/auth/login", json={"email": email, "password": password})


class AuthTests(unittest.TestCase):
    def setUp(self):
        self.h = _Harness()

        def fake_send(to_email, link):
            self.h.sent.append((to_email, link))

        self.patch = mock.patch.object(auth_module, "send_confirmation_email", side_effect=fake_send)
        self.patch.start()

    def tearDown(self):
        self.patch.stop()

    def test_signup_sends_confirmation_and_rejects_duplicate_email(self):
        r = self.h.request("POST", "/api/v1/auth/signup",
                           json={"email": "Ana@Example.com", "password": "correct-horse", "role": "responder"})
        self.assertEqual(r.status_code, 201, r.text)
        self.assertEqual(self.h.sent[-1][0], "ana@example.com")

        r = self.h.request("POST", "/api/v1/auth/signup",
                           json={"email": "ana@example.com", "password": "another-pass", "role": "admin"})
        self.assertEqual(r.status_code, 409)

    def test_unconfirmed_signup_again_resends_and_retires_old_link(self):
        self.h.request("POST", "/api/v1/auth/signup",
                       json={"email": "fay@example.com", "password": "correct-horse", "role": "responder"})
        old_token = self.h.token_from_last_email()

        r = self.h.request("POST", "/api/v1/auth/signup",
                           json={"email": "fay@example.com", "password": "correct-horse", "role": "responder"})
        self.assertEqual(r.status_code, 201, r.text)
        new_token = self.h.token_from_last_email()

        self.assertEqual(self.h.request("GET", f"/api/v1/auth/confirm?token={old_token}").status_code, 400)
        self.assertEqual(self.h.request("GET", f"/api/v1/auth/confirm?token={new_token}").status_code, 200)

    def test_unconfirmed_signup_again_with_wrong_password_is_rejected(self):
        self.h.request("POST", "/api/v1/auth/signup",
                       json={"email": "gia@example.com", "password": "correct-horse", "role": "responder"})
        r = self.h.request("POST", "/api/v1/auth/signup",
                           json={"email": "gia@example.com", "password": "someone-else", "role": "responder"})
        self.assertEqual(r.status_code, 409)

    def test_login_checks_existence_password_and_confirmation(self):
        self.assertEqual(self.h.login("nobody@example.com").status_code, 404)

        self.h.request("POST", "/api/v1/auth/signup",
                       json={"email": "ben@example.com", "password": "correct-horse", "role": "responder"})
        self.assertEqual(self.h.login("ben@example.com").status_code, 403)

        self.h.request("GET", f"/api/v1/auth/confirm?token={self.h.token_from_last_email()}")
        self.assertEqual(self.h.login("ben@example.com", "wrong-password").status_code, 401)
        self.assertEqual(self.h.login("ben@example.com").status_code, 200)

    def test_confirmation_link_works_once(self):
        self.h.request("POST", "/api/v1/auth/signup",
                       json={"email": "cy@example.com", "password": "correct-horse", "role": "responder"})
        token = self.h.token_from_last_email()
        self.assertEqual(self.h.request("GET", f"/api/v1/auth/confirm?token={token}").status_code, 200)
        self.assertEqual(self.h.request("GET", f"/api/v1/auth/confirm?token={token}").status_code, 400)

    def test_admin_request_waits_for_approval(self):
        self.h.request("POST", "/api/v1/auth/signup",
                       json={"email": "dee@example.com", "password": "correct-horse", "role": "admin"})
        self.h.request("GET", f"/api/v1/auth/confirm?token={self.h.token_from_last_email()}")
        self.assertEqual(self.h.login("dee@example.com").status_code, 403)

    def test_protected_routes_require_login(self):
        self.assertEqual(self.h.request("GET", "/api/v1/dashboard/metrics").status_code, 401)
        self.assertEqual(self.h.request("GET", "/api/v1/accidents").status_code, 401)

    def test_responder_cannot_manage_cameras_or_users(self):
        self.h.signup_and_confirm("resp@example.com", "responder")
        cookies = dict(self.h.login("resp@example.com").cookies)

        self.assertEqual(self.h.request("GET", "/api/v1/devices/zones", cookies=cookies).status_code, 200)
        self.assertEqual(self.h.request("POST", "/api/v1/devices/cameras/probe", cookies=cookies, json={}).status_code, 403)
        self.assertEqual(self.h.request("GET", "/api/v1/auth/users", cookies=cookies).status_code, 403)

    def test_admin_can_approve_pending_admin(self):
        self.h.signup_and_confirm("boss@example.com", "admin")
        self.h.make_admin_active("boss@example.com")
        boss = dict(self.h.login("boss@example.com").cookies)

        self.h.request("POST", "/api/v1/auth/signup",
                       json={"email": "new@example.com", "password": "correct-horse", "role": "admin"})
        self.h.request("GET", f"/api/v1/auth/confirm?token={self.h.token_from_last_email()}")
        pending = self.h.request("GET", "/api/v1/auth/users", cookies=boss).json()
        new_id = next(u["id"] for u in pending if u["email"] == "new@example.com")

        self.assertEqual(self.h.request("POST", f"/api/v1/auth/users/{new_id}/approve", cookies=boss).status_code, 200)
        self.assertEqual(self.h.login("new@example.com").status_code, 200)

    def test_logout_ends_the_session(self):
        self.h.signup_and_confirm("eve@example.com", "responder")
        cookies = dict(self.h.login("eve@example.com").cookies)
        self.assertEqual(self.h.request("GET", "/api/v1/auth/me", cookies=cookies).status_code, 200)

        self.h.request("POST", "/api/v1/auth/logout", cookies=cookies)
        self.assertEqual(self.h.request("GET", "/api/v1/auth/me", cookies=cookies).status_code, 401)


if __name__ == "__main__":
    unittest.main()
