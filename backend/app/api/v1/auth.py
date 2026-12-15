import re
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import SESSION_COOKIE, get_current_user, require_admin
from app.core.config import settings
from app.core.security import MIN_PASSWORD_LENGTH, hash_password, hash_token, new_token, verify_password
from app.db.session import get_db
from app.models.auth import (
    ROLE_ADMIN, ROLE_RESPONDER, STATUS_ACTIVE, STATUS_DISABLED, STATUS_PENDING_APPROVAL, STATUS_UNCONFIRMED,
    EmailToken, User, UserSession,
)
from app.services.mailer import MailNotConfigured, send_confirmation_email

router = APIRouter(prefix="/auth", tags=["auth"])

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
CONFIRM_TTL_HOURS = 24


class SignupRequest(BaseModel):
    email:    str = Field(..., max_length=255)
    password: str = Field(..., min_length=MIN_PASSWORD_LENGTH, max_length=128)
    role:     Literal["admin", "responder"]


class LoginRequest(BaseModel):
    email:    str
    password: str


class UserOut(BaseModel):
    id:     int
    email:  str
    role:   str
    status: str


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _normalise_email(email: str) -> str:
    cleaned = email.strip().lower()
    if not _EMAIL_RE.match(cleaned):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail="Enter a valid email address")
    return cleaned


def _user_out(user: User) -> UserOut:
    return UserOut(id=user.id, email=user.email, role=user.role, status=user.status)


@router.post("/signup", status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, db: Session = Depends(get_db)):
    email = _normalise_email(payload.email)
    existing: Optional[User] = db.query(User).filter(User.email == email).first()
    created = existing is None
    if existing is not None:
        # Unconfirmed sign-up again with the right password: send a fresh link and retire the old ones.
        if existing.status != STATUS_UNCONFIRMED or not verify_password(payload.password, existing.password_hash):
            raise HTTPException(status_code=status.HTTP_409_CONFLICT,
                                detail="An account with this email already exists. Sign in instead.")
        db.query(EmailToken).filter(EmailToken.user_id == existing.id, EmailToken.used_at.is_(None)).update(
            {"used_at": _utcnow()})
        user = existing
    else:
        user = User(email=email, password_hash=hash_password(payload.password),
                    role=payload.role, status=STATUS_UNCONFIRMED)
        db.add(user)
        db.flush()

    token = new_token()
    db.add(EmailToken(user_id=user.id, token_hash=hash_token(token),
                      expires_at=_utcnow() + timedelta(hours=CONFIRM_TTL_HOURS)))
    db.commit()

    link = f"{settings.PUBLIC_APP_URL.rstrip('/')}/confirm-email?token={token}"
    try:
        send_confirmation_email(email, link)
    except MailNotConfigured as exc:
        if created:
            db.delete(user)
            db.commit()
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except Exception:
        if created:
            db.delete(user)
            db.commit()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY,
                            detail="Could not send the confirmation email. Try again in a moment.")

    return {"message": "We sent a confirmation link to your email. Open it to finish creating your account."}


@router.get("/confirm")
def confirm_email(token: str, db: Session = Depends(get_db)):
    row = db.query(EmailToken).filter(EmailToken.token_hash == hash_token(token)).first()
    if row is None or row.used_at is not None or row.expires_at < _utcnow():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail="This confirmation link is invalid or has expired.")
    user = db.query(User).filter(User.id == row.user_id).first()
    row.used_at = _utcnow()
    user.status = STATUS_PENDING_APPROVAL if user.role == ROLE_ADMIN else STATUS_ACTIVE
    db.commit()
    return {"status": user.status, "role": user.role}


@router.post("/login")
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    email = _normalise_email(payload.email)
    user: Optional[User] = db.query(User).filter(User.email == email).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND,
                            detail="No account uses this email. Sign up first.")
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect password.")
    if user.status == STATUS_UNCONFIRMED:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Confirm your email first. Check your inbox for the link.")
    if user.status == STATUS_PENDING_APPROVAL:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN,
                            detail="Your administrator access is waiting for approval.")
    if user.status == STATUS_DISABLED:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This account is disabled.")

    token = new_token()
    db.add(UserSession(token_hash=hash_token(token), user_id=user.id,
                       expires_at=_utcnow() + timedelta(hours=settings.SESSION_TTL_HOURS)))
    db.commit()
    response.set_cookie(
        SESSION_COOKIE, token,
        max_age=settings.SESSION_TTL_HOURS * 3600,
        httponly=True, secure=settings.COOKIE_SECURE, samesite="lax", path="/",
    )
    return _user_out(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        db.query(UserSession).filter(UserSession.token_hash == hash_token(token)).delete()
        db.commit()
    response.delete_cookie(SESSION_COOKIE, path="/")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return _user_out(user)


@router.get("/users", response_model=list[UserOut])
def list_pending_admins(status_filter: str = STATUS_PENDING_APPROVAL, admin: User = Depends(require_admin),
                        db: Session = Depends(get_db)):
    rows = db.query(User).filter(User.status == status_filter).order_by(User.created_at).all()
    return [_user_out(u) for u in rows]


@router.post("/users/{user_id}/approve", response_model=UserOut)
def approve_admin(user_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None or user.status != STATUS_PENDING_APPROVAL:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No pending request found")
    user.status = STATUS_ACTIVE
    db.commit()
    return _user_out(user)


@router.post("/users/{user_id}/disable", response_model=UserOut)
def disable_user(user_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if user_id == admin.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot disable your own account")
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    user.status = STATUS_DISABLED
    db.query(UserSession).filter(UserSession.user_id == user.id).delete()
    db.commit()
    return _user_out(user)
