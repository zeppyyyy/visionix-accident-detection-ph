"""add kvs channel tracking columns to cameras

Revision ID: a848f40c29bb
Revises: 237e6942e097
Create Date: 2026-09-22 22:01:42.285180

Trimmed from the raw autogenerate output. The same pre-existing drift noted
in the baseline revision (237e6942e097's docstring — TEXT/VARCHAR mismatch,
missing indexes, FK ON DELETE behavior) showed up again here and is left out
for the same reason: not what this revision is for.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a848f40c29bb'
down_revision: Union[str, Sequence[str], None] = '237e6942e097'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('cameras', sa.Column('kvs_channel_arn', sa.String(length=200), nullable=True))
    op.add_column('cameras', sa.Column('kvs_status', sa.String(length=20), nullable=True))
    op.add_column('cameras', sa.Column('kvs_error', sa.String(length=300), nullable=True))


def downgrade() -> None:
    op.drop_column('cameras', 'kvs_error')
    op.drop_column('cameras', 'kvs_status')
    op.drop_column('cameras', 'kvs_channel_arn')
