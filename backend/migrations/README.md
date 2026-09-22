# Legacy migrations (superseded)

This directory holds `004_accident_events_extended.sql`, a manual script meant to be
pasted into pgAdmin's Query Tool. It predates Alembic and is kept only as a
historical record of how the `accident_events` columns were originally added.

**Schema changes now go through `backend/alembic/` (Alembic).** Do not add new
files here — run `alembic revision --autogenerate -m "..."` instead, review the
generated diff before applying it, then `alembic upgrade head`.

The idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` runner in
`app/main.py`'s `_migrate()` is left in place as a safety net for older
deployments that predate Alembic — it is not to be extended with new columns
going forward; new columns belong in an Alembic revision.
