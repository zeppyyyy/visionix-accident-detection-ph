"""Finding 2 regression test: a validation error response must never echo
back the plaintext camera password.

Pydantic v2 + FastAPI's default RequestValidationError serialization puts
the ENTIRE offending request body — including "password" — into each
error's "input" field. The frontend only reads detail[0].msg, but the raw
password is still present in the actual HTTP response body. This is fixed
by app.core.error_handlers.validation_exception_handler, registered
globally in app.main on RequestValidationError, which strips "input"/"ctx"
from every error while keeping "loc"/"msg"/"type" (what the frontend uses)
intact.
"""
import unittest
from unittest import mock

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError

from app.core.error_handlers import sanitize_validation_errors, validation_exception_handler
from tests.support import build_client

REAL_LOOKING_PASSWORD = "Sup3r$ecret!Pass#99"


def _app_with_handler():
    """The same lightweight test app tests/support.py builds for the devices
    router, plus the global RequestValidationError handler main.py registers
    (registered here directly, so this test doesn't need to import the heavy
    app.main module just to exercise the handler)."""
    client, manager, Session, devices_module = build_client()
    app: FastAPI = client._app  # SyncClient wraps exactly one FastAPI app instance
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    return client, manager, Session, devices_module


class ValidationErrorHandlerUnitTests(unittest.TestCase):
    """Direct unit test of the sanitizer, independent of any HTTP transport."""

    def test_strips_input_and_ctx_keeps_loc_msg_type(self):
        raw_errors = [{
            "type": "value_error",
            "loc": ("body", "password"),
            "msg": "Value error, Enter the camera's IP address / host (or a full stream URL)",
            "input": {"host": "", "password": REAL_LOOKING_PASSWORD},
            "ctx": {"error": ValueError(REAL_LOOKING_PASSWORD)},
            "url": "https://errors.pydantic.dev/2/v/value_error",
        }]
        cleaned = sanitize_validation_errors(raw_errors)
        self.assertEqual(len(cleaned), 1)
        self.assertNotIn("input", cleaned[0])
        self.assertNotIn("ctx", cleaned[0])
        self.assertEqual(cleaned[0]["msg"], raw_errors[0]["msg"])
        self.assertEqual(cleaned[0]["type"], "value_error")
        self.assertEqual(cleaned[0]["loc"], ("body", "password"))
        # Belt and suspenders: the password must not survive anywhere in the
        # cleaned structure, not just not under a named key.
        self.assertNotIn(REAL_LOOKING_PASSWORD, str(cleaned))


class ValidationErrorHandlerHttpTests(unittest.TestCase):
    def test_probe_validation_error_never_leaks_password_in_response_body(self):
        client, manager, Session, devices_module = _app_with_handler()
        # Empty host triggers ProbeRequestSchema.merge_url_into_fields' raise
        # ValueError("Enter the camera's IP address...") via model_validator.
        r = client.post("/api/v1/devices/cameras/probe", json=dict(
            host="", username="admin", password=REAL_LOOKING_PASSWORD,
        ))
        self.assertEqual(r.status_code, 422)
        self.assertNotIn(REAL_LOOKING_PASSWORD, r.text)
        detail = r.json()["detail"]
        self.assertTrue(detail)
        for err in detail:
            self.assertNotIn("input", err)
            self.assertNotIn("ctx", err)
        # The frontend's existing display path (detail[0].msg) must still work.
        self.assertIn("msg", detail[0])

    def test_add_camera_validation_error_never_leaks_password_via_malformed_url(self):
        client, manager, Session, devices_module = _app_with_handler()
        # A malformed pasted URL (non-numeric port) makes parse_stream_url()
        # raise ValueError("Invalid port") inside the same model_validator,
        # on the /cameras (CameraCreate) endpoint.
        r = client.post("/api/v1/devices/cameras", json=dict(
            display_name="Gate", purok_name="Purok 1",
            stream_url="rtsp://10.0.0.5:notaport/live",
            password=REAL_LOOKING_PASSWORD,
        ))
        self.assertEqual(r.status_code, 422)
        self.assertNotIn(REAL_LOOKING_PASSWORD, r.text)


if __name__ == "__main__":
    unittest.main()
