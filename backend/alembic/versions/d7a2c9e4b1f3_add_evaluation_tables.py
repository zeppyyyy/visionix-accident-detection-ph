"""add evaluation measurement tables

Revision ID: d7a2c9e4b1f3
Revises: c4e1d7a9f2b0
Create Date: 2026-10-05

Each table is created only when absent, because the backend also creates missing tables at startup.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'd7a2c9e4b1f3'
down_revision: Union[str, Sequence[str], None] = 'c4e1d7a9f2b0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _has_table(name: str) -> bool:
    return sa.inspect(op.get_bind()).has_table(name)


def upgrade() -> None:
    if not _has_table('pipeline_minutes'):
        op.create_table(
            'pipeline_minutes',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('camera_id', sa.String(length=16), nullable=False),
            sa.Column('minute', sa.DateTime(), nullable=False),
            sa.Column('frames', sa.Integer(), nullable=False),
            sa.Column('processing_ms_sum', sa.Float(), nullable=False),
            sa.Column('alerts_emitted', sa.Integer(), nullable=False),
            sa.Column('alert_latency_ms_sum', sa.Float(), nullable=False),
            sa.Column('alerts_delivered', sa.Integer(), nullable=False),
            sa.Column('delivery_ms_sum', sa.Float(), nullable=False),
            sa.Column('vehicle_crops', sa.Integer(), nullable=False),
            sa.Column('plate_reads', sa.Integer(), nullable=False),
        )
        op.create_index('ix_pipeline_minutes_camera_id', 'pipeline_minutes', ['camera_id'])
        op.create_index('ix_pipeline_minutes_minute', 'pipeline_minutes', ['minute'])

    if not _has_table('camera_status_events'):
        op.create_table(
            'camera_status_events',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('camera_id', sa.String(length=16), nullable=False),
            sa.Column('status', sa.String(length=10), nullable=False),
            sa.Column('changed_at', sa.DateTime(), nullable=False),
        )
        op.create_index('ix_camera_status_events_camera_id', 'camera_status_events', ['camera_id'])
        op.create_index('ix_camera_status_events_changed_at', 'camera_status_events', ['changed_at'])

    if not _has_table('plate_reads'):
        op.create_table(
            'plate_reads',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('camera_id', sa.String(length=16), nullable=False),
            sa.Column('read_at', sa.DateTime(), nullable=False),
            sa.Column('plate_text', sa.String(length=16), nullable=False),
            sa.Column('crop_width', sa.Integer(), nullable=False),
            sa.Column('true_plate', sa.String(length=16), nullable=True),
            sa.Column('verified_at', sa.DateTime(), nullable=True),
        )
        op.create_index('ix_plate_reads_camera_id', 'plate_reads', ['camera_id'])
        op.create_index('ix_plate_reads_read_at', 'plate_reads', ['read_at'])

    if not _has_table('evaluation_records'):
        op.create_table(
            'evaluation_records',
            sa.Column('id', sa.Integer(), primary_key=True, autoincrement=True),
            sa.Column('kind', sa.String(length=30), nullable=False),
            sa.Column('label', sa.String(length=200), nullable=False),
            sa.Column('value_number', sa.Float(), nullable=True),
            sa.Column('unit', sa.String(length=20), nullable=True),
            sa.Column('conditions', sa.Text(), nullable=True),
            sa.Column('recorded_at', sa.DateTime(), nullable=False),
        )
        op.create_index('ix_evaluation_records_kind', 'evaluation_records', ['kind'])
        op.create_index('ix_evaluation_records_recorded_at', 'evaluation_records', ['recorded_at'])


def downgrade() -> None:
    op.drop_table('evaluation_records')
    op.drop_table('plate_reads')
    op.drop_table('camera_status_events')
    op.drop_table('pipeline_minutes')
