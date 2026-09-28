"""Shared FastAPI exception handlers.

Kept in a tiny, dependency-light module (no app.main import) so tests can
register the same handler on a lightweight test app without paying for
app.main's heavy startup (DB migrations, model loading, etc.).
"""
from __future__ import annotations

from typing import Any, Dict, List

from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

# Keys that can carry the raw, unvalidated request payload (e.g. a plaintext
# camera password) back to the client. Pydantic v2 / FastAPI's default error
# serialization includes the entire offending input under "input", and
# sometimes the original value again inside "ctx". Drop both — "loc"/"msg"/
# "type" carry everything the frontend actually displays.
_UNSAFE_KEYS = ("input", "ctx")


def sanitize_validation_errors(errors: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Strip fields that can echo raw request data (e.g. a plaintext password)."""
    return [{k: v for k, v in err.items() if k not in _UNSAFE_KEYS} for err in errors]


async def validation_exception_handler(request, exc: RequestValidationError) -> JSONResponse:
    """Replacement for FastAPI's default RequestValidationError handler.

    Same response shape (`{"detail": [...]}`) and status code (422) as the
    default, so the frontend's existing `detail[0].msg` display is unchanged
    — only the leak-prone "input"/"ctx" fields are removed from each error.
    """
    return JSONResponse(
        status_code=422,
        content=jsonable_encoder({"detail": sanitize_validation_errors(exc.errors())}),
    )
