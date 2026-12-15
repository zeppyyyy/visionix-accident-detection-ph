from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String

from app.db.session import Base

ROLE_ADMIN = "admin"
ROLE_RESPONDER = "responder"
ROLES = (ROLE_ADMIN, ROLE_RESPONDER)

STATUS_UNCONFIRMED = "unconfirmed"        # email not yet confirmed
STATUS_PENDING_APPROVAL = "pending_approval"  # admin role requested, waiting for an administrator
STATUS_ACTIVE = "active"
STATUS_DISABLED = "disabled"


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id            = Column(Integer, primary_key=True, autoincrement=True)
    email         = Column(String(255), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role          = Column(String(20), nullable=False)
    status        = Column(String(20), nullable=False, default=STATUS_UNCONFIRMED)
    created_at    = Column(DateTime, nullable=False, default=_utcnow)


class EmailToken(Base):
    __tablename__ = "email_tokens"

    id         = Column(Integer, primary_key=True, autoincrement=True)
    user_id    = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(64), unique=True, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used_at    = Column(DateTime, nullable=True)


class UserSession(Base):
    __tablename__ = "user_sessions"

    token_hash = Column(String(64), primary_key=True)
    user_id    = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, nullable=False, default=_utcnow)
