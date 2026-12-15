import asyncio
import unittest
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import FastAPI
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import get_current_user
from app.api.v1 import router as api_v1_router
from app.db.session import Base, get_db
from app.models import auth as auth_models  # noqa: F401
from app.models import device as device_models
from app.models import evaluation as evaluation_models
from app.models.auth import ROLE_ADMIN, STATUS_ACTIVE, User
from app.services import evaluation_metrics as em


class MetricFormulaTests(unittest.TestCase):
    def test_precision_and_false_alarm_need_reviews(self):
        self.assertIsNone(em.precision(0, 0))
        self.assertEqual(em.precision(3, 1), 0.75)

    def test_recall_needs_true_incidents(self):
        self.assertIsNone(em.recall(2, 0))
        self.assertEqual(em.recall(2, 4), 0.5)
        self.assertEqual(em.recall(5, 4), 1.0)

    def test_f1_needs_both_inputs(self):
        self.assertIsNone(em.f1(None, 0.5))
        self.assertAlmostEqual(em.f1(0.5, 0.5), 0.5)

    def test_plate_buckets_cover_the_resolution_ranges(self):
        self.assertEqual(em.plate_bucket(40), "under 60 px")
        self.assertEqual(em.plate_bucket(60), "60–99 px")
        self.assertEqual(em.plate_bucket(120), "100–149 px")
        self.assertEqual(em.plate_bucket(300), "150 px and wider")


class EvaluationApiTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        Base.metadata.create_all(engine)
        self.Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)

        def override_db():
            db = self.Session()
            try:
                yield db
            finally:
                db.close()

        admin = User(id=1, email="a@example.com", password_hash="x", role=ROLE_ADMIN, status=STATUS_ACTIVE)
        app = FastAPI()
        app.include_router(api_v1_router)
        app.dependency_overrides[get_db] = override_db
        app.dependency_overrides[get_current_user] = lambda: admin
        self.app = app

    def _request(self, method, path, json=None):
        async def go():
            transport = httpx.ASGITransport(app=self.app)
            async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
                return await c.request(method, path, json=json)
        return asyncio.run(go())

    def _metric(self, body, key):
        return next(m for m in body["metrics"] if m["key"] == key)

    def test_recall_is_not_measured_until_a_ground_truth_review_exists(self):
        db = self.Session()
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        for st in ("confirmed", "confirmed", "rejected"):
            db.add(device_models.AccidentEvent(camera_id=None, detected_at=now, status=st, vehicles="[]", confidence=0.9))
        db.commit()
        db.close()

        body = self._request("GET", "/api/v1/evaluation/summary?days=30").json()
        self.assertEqual(self._metric(body, "precision")["status"], "measured")
        self.assertAlmostEqual(self._metric(body, "precision")["value"], 66.666, places=1)
        self.assertEqual(self._metric(body, "recall")["status"], "not_measured")
        self.assertEqual(self._metric(body, "false_positive_rate")["status"], "not_measured")
        self.assertEqual(self._metric(body, "accuracy")["status"], "not_measured")

        r = self._request("POST", "/api/v1/evaluation/records", json={
            "kind": "ground_truth_review", "label": "Footage review", "value_number": 4})
        self.assertEqual(r.status_code, 201, r.text)
        body = self._request("GET", "/api/v1/evaluation/summary?days=30").json()
        self.assertEqual(self._metric(body, "recall")["status"], "measured")
        self.assertAlmostEqual(self._metric(body, "recall")["value"], 50.0)

    def test_detection_distance_records_are_listed_with_conditions(self):
        r = self._request("POST", "/api/v1/evaluation/records", json={
            "kind": "detection_distance", "label": "Car at 5 m", "value_number": 5, "unit": "m",
            "conditions": "daylight, 1080p, 6 mm lens"})
        self.assertEqual(r.status_code, 201, r.text)
        body = self._request("GET", "/api/v1/evaluation/summary?days=30").json()
        self.assertEqual(body["detection_distance"][0]["conditions"], "daylight, 1080p, 6 mm lens")

    def test_plate_verification_drives_plate_accuracy(self):
        db = self.Session()
        db.add(evaluation_models.PlateRead(camera_id="CAM-1", plate_text="ABC1234", crop_width=120,
                                           read_at=datetime.now(timezone.utc).replace(tzinfo=None)))
        db.add(evaluation_models.PlateRead(camera_id="CAM-1", plate_text="XYZ9876", crop_width=40,
                                           read_at=datetime.now(timezone.utc).replace(tzinfo=None)))
        db.commit()
        ids = [p.id for p in db.query(evaluation_models.PlateRead).order_by(evaluation_models.PlateRead.id).all()]
        db.close()

        pending = self._request("GET", "/api/v1/evaluation/plate-reads").json()
        self.assertEqual(len(pending), 2)
        self.assertEqual(self._request("PATCH", f"/api/v1/evaluation/plate-reads/{ids[0]}",
                                       json={"true_plate": "abc1234"}).status_code, 200)
        self._request("PATCH", f"/api/v1/evaluation/plate-reads/{ids[1]}", json={"true_plate": "XYZ9877"})

        body = self._request("GET", "/api/v1/evaluation/summary?days=30").json()
        self.assertAlmostEqual(self._metric(body, "plate_accuracy")["value"], 50.0)
        buckets = {b["label"]: b for b in body["plate_buckets"]}
        self.assertEqual(buckets["100–149 px"]["accuracy"], 1.0)
        self.assertEqual(buckets["under 60 px"]["accuracy"], 0.0)


if __name__ == "__main__":
    unittest.main()
