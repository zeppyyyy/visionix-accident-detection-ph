from datetime import datetime, timezone
from typing import Optional

from fastapi import Depends, HTTPException, Request, WebSocket, status
from sqlalchemy.orm import Session

from app.core.security import hash_token
from app.db.session import SessionLocal, get_db
from app.models.auth import ROLE_ADMIN, STATUS_ACTIVE, User, UserSession

SESSION_COOKIE = "visionix_session"


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def user_from_token(db: Session, token: Optional[str]) -> Optional[User]:
    if not token:
        return None
    row = db.query(UserSession).filter(UserSession.token_hash == hash_token(token)).first()
    if row is None or row.expires_at < _utcnow():
        return None
    user = db.query(User).filter(User.id == row.user_id).first()
    if user is None or user.status != STATUS_ACTIVE:
        return None
    return user


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    user = user_from_token(db, request.cookies.get(SESSION_COOKIE))
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Sign in to continue")
    return user


def require_roles(*roles: str):
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                                detail="Your role does not allow this action")
        return user
    return checker


require_admin = require_roles(ROLE_ADMIN)
require_any_active = get_current_user


def websocket_user(websocket: WebSocket) -> Optional[User]:
    """WebSocket handshakes carry the same session cookie. Opens its own DB session."""
    db = SessionLocal()
    try:
        return user_from_token(db, websocket.cookies.get(SESSION_COOKIE))
    finally:
        db.close()
