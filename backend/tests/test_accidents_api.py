import asyncio
import unittest
from datetime import datetime

import httpx
from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.v1 import accidents as accidents_module
from app.db.session import Base, get_db
from app.models.device import AccidentEvent


def _event(when: datetime, status: str = "confirmed") -> AccidentEvent:
    return AccidentEvent(camera_id=None, detected_at=when, status=status, vehicles="[]", confidence=0.9)


class AccidentsListTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(engine)
        Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
        self.Session = Session
        db = Session()
        # stored as naive UTC
        self.ids = {}
        for name, when, status in [
            ("dec25", datetime(2025, 12, 31, 23, 30), "confirmed"),
            ("jan26", datetime(2026, 1, 1, 0, 30),   "pending"),
            ("sep26", datetime(2026, 9, 24, 7, 0),   "confirmed"),
        ]:
            ev = _event(when, status)
            db.add(ev)
            db.commit()
            self.ids[name] = ev.id
        db.close()

        def override():
            d = Session()
            try:
                yield d
            finally:
                d.close()

        app = FastAPI()
        app.include_router(accidents_module.router, prefix="/api/v1")
        app.dependency_overrides[get_db] = override
        self.app = app

    def _get(self, params):
        async def go():
            transport = httpx.ASGITransport(app=self.app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
                return await c.get("/api/v1/accidents", params=params)
        return asyncio.run(go())

    def _ids(self, **params):
        r = self._get(params)
        self.assertEqual(r.status_code, 200, r.text)
        return [row["id"] for row in r.json()]

    def test_default_is_newest_first(self):
        self.assertEqual(self._ids(), [self.ids["sep26"], self.ids["jan26"], self.ids["dec25"]])

    def test_oldest_first(self):
        self.assertEqual(self._ids(order="oldest"), [self.ids["dec25"], self.ids["jan26"], self.ids["sep26"]])

    def test_invalid_order_is_422(self):
        self.assertEqual(self._get({"order": "sideways"}).status_code, 422)

    def test_since_is_inclusive_until_is_exclusive(self):
        self.assertEqual(self._ids(since="2026-01-01T00:30:00"), [self.ids["sep26"], self.ids["jan26"]])
        self.assertEqual(self._ids(until="2026-01-01T00:30:00"), [self.ids["dec25"]])

    def test_range_year(self):
        self.assertEqual(self._ids(since="2026-01-01T00:00:00Z", until="2027-01-01T00:00:00Z"),
                         [self.ids["sep26"], self.ids["jan26"]])

    def test_offset_instants_are_converted_to_utc(self):
        # 2026-01-01 08:00 at +08:00 == 2026-01-01 00:00 UTC -> includes jan26 (00:30 UTC), excludes dec25
        self.assertEqual(self._ids(since="2026-01-01T08:00:00+08:00", until="2026-01-02T08:00:00+08:00"),
                         [self.ids["jan26"]])

    def test_filters_combine(self):
        self.assertEqual(self._ids(since="2026-01-01T00:00:00Z", status="pending"), [self.ids["jan26"]])

    def test_detected_at_is_serialized_as_utc(self):
        row = self._get({"limit": 1}).json()[0]
        self.assertTrue(row["detected_at"].endswith("+00:00"), row["detected_at"])
        self.assertEqual(row["detected_at"][:19], "2026-09-24T07:00:00")

    def test_has_clip_filters_before_limit(self):
        db = self.Session()
        db.query(AccidentEvent).filter(AccidentEvent.id == self.ids["sep26"]).update({"clip_path": "a.mp4"})
        db.commit()
        db.close()
        self.assertEqual(self._ids(has_clip="true", limit=1), [self.ids["sep26"]])

    def test_limit_still_applies_after_filter(self):
        self.assertEqual(self._ids(limit=1, order="oldest"), [self.ids["dec25"]])


if __name__ == "__main__":
    unittest.main()
