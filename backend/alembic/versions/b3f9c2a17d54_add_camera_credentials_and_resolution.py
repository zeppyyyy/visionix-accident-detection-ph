"""add camera credentials and resolution columns

Revision ID: b3f9c2a17d54
Revises: a848f40c29bb
Create Date: 2026-09-24

Adds cameras.username / password_enc / width / height, then moves any credentials
embedded in an existing stream_url into the new columns (password encrypted with
app/services/camera_credentials.py) and rewrites stream_url without them.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'b3f9c2a17d54'
down_revision: Union[str, Sequence[str], None] = 'a848f40c29bb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('cameras', sa.Column('username', sa.String(length=100), nullable=True))
    op.add_column('cameras', sa.Column('password_enc', sa.Text(), nullable=True))
    op.add_column('cameras', sa.Column('width', sa.Integer(), nullable=True))
    op.add_column('cameras', sa.Column('height', sa.Integer(), nullable=True))

    from app.services.camera_credentials import encrypt, split_legacy_credentials

    bind = op.get_bind()
    rows = bind.execute(sa.text("SELECT id, stream_url FROM cameras WHERE stream_url LIKE '%@%'")).fetchall()
    for cam_id, url in rows:
        clean, username, password = split_legacy_credentials(url)
        if username is None:
            continue
        bind.execute(
            sa.text("UPDATE cameras SET stream_url=:u, username=:n, password_enc=:p WHERE id=:i"),
            {"u": clean, "n": username, "p": encrypt(password) if password else None, "i": cam_id},
        )


def downgrade() -> None:
    with op.batch_alter_table('cameras') as batch:
        batch.drop_column('height')
        batch.drop_column('width')
        batch.drop_column('password_enc')
        batch.drop_column('username')
