"""baseline: capture current live schema

Revision ID: 237e6942e097
Revises:
Create Date: 2026-09-22 09:19:54.761760

This is a deliberate no-op baseline, NOT the raw autogenerate output.

Deploying this: the live DB gets `alembic stamp 237e6942e097` (marks it as
already here, runs nothing). A fresh DB still gets its schema from
`Base.metadata.create_all()` in app/main.py, same as before — Alembic does
not yet own initial schema creation; it owns every change from this point
forward. Do not add real DDL to this revision after it has been stamped
anywhere; open a new revision instead.

Running `alembic revision --autogenerate` against the live DB while writing
this baseline surfaced real drift between the live schema and the ORM models
that is EXPLICITLY NOT applied here (left for a deliberate follow-up, since
none of it is what "add migration tooling" was asked to change):

  1. Six indexes exist on the live DB with no matching declaration in
     app/models/device.py: idx_ae_camera_status, idx_ae_detected_at,
     idx_ae_involves_person, idx_ae_status_person (all on accident_events),
     idx_alerts_camera (alerts), idx_de_camera_at (detection_events). A fresh
     DB built from create_all() today would silently come up WITHOUT these —
     a real perf-relevant gap for anyone standing up a new environment.
  2. Every camera_id foreign key on the live DB (accident_events, alerts,
     cameras.zone_id, detection_events, incidents) is `ON DELETE SET NULL`.
     The ORM's `ForeignKey(...)` declarations don't specify `ondelete=`, so
     create_all() on a fresh DB would create these WITHOUT that behavior —
     deleting a camera/zone would then fail or cascade differently than in
     production, depending on the default.
  3. accident_events.vehicles / vehicle_types are TEXT on the live DB vs.
     String(2000)/String(300) on the model — functionally near-identical in
     Postgres (VARCHAR(n) is a length-checked TEXT), not urgent.

Recommended follow-up (separate revision, reviewed on its own): update the
ORM model declarations to match what's already true in production (add
`index=True`/explicit Index(...) for #1, `ondelete="SET NULL"` for #2), then
autogenerate again — at that point the diff should be empty, confirming
model and DB finally agree.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '237e6942e097'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """No-op — see module docstring."""
    pass


def downgrade() -> None:
    """No-op — see module docstring."""
    pass
