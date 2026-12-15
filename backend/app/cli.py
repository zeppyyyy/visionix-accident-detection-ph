"""Local administration commands. Run from backend/:

    python -m app.cli create-admin you@example.com
    python -m app.cli approve-admin you@example.com   # activate a pending administrator request

Creates an active administrator directly, without email confirmation. Use it once to bootstrap
the first administrator, then approve further administrators from inside the app.
"""
import argparse
import getpass
import re
import sys

from app.core.security import MIN_PASSWORD_LENGTH, hash_password
from app.db.session import Base, SessionLocal, engine
from app.models import auth as auth_models

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def create_admin(email: str) -> int:
    email = email.strip().lower()
    if not _EMAIL_RE.match(email):
        print("Enter a valid email address.", file=sys.stderr)
        return 2
    password = getpass.getpass("Password: ")
    if len(password) < MIN_PASSWORD_LENGTH:
        print(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.", file=sys.stderr)
        return 2
    if getpass.getpass("Repeat password: ") != password:
        print("Passwords do not match.", file=sys.stderr)
        return 2

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        existing = db.query(auth_models.User).filter(auth_models.User.email == email).first()
        if existing is not None:
            print(f"An account for {email} already exists.", file=sys.stderr)
            return 1
        db.add(auth_models.User(
            email=email,
            password_hash=hash_password(password),
            role=auth_models.ROLE_ADMIN,
            status=auth_models.STATUS_ACTIVE,
        ))
        db.commit()
    finally:
        db.close()
    print(f"Administrator {email} created. Sign in at the app with this email and password.")
    return 0


def approve_admin(email: str) -> int:
    """Activate an administrator request that is waiting for approval. Local shell access only."""
    email = email.strip().lower()
    db = SessionLocal()
    try:
        user = db.query(auth_models.User).filter(auth_models.User.email == email).first()
        if user is None:
            print(f"No account for {email}.", file=sys.stderr)
            return 1
        if user.role != auth_models.ROLE_ADMIN or user.status != auth_models.STATUS_PENDING_APPROVAL:
            print(f"{email} is not waiting for administrator approval (role={user.role}, status={user.status}).",
                  file=sys.stderr)
            return 1
        user.status = auth_models.STATUS_ACTIVE
        db.commit()
    finally:
        db.close()
    print(f"Administrator {email} approved. They can sign in now.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    admin = sub.add_parser("create-admin", help="create the first active administrator")
    admin.add_argument("email")
    approve = sub.add_parser("approve-admin", help="approve an administrator request waiting for approval")
    approve.add_argument("email")
    args = parser.parse_args()
    if args.command == "create-admin":
        return create_admin(args.email)
    if args.command == "approve-admin":
        return approve_admin(args.email)
    return 2


if __name__ == "__main__":
    sys.exit(main())
