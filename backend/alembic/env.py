from logging.config import fileConfig

from sqlalchemy import create_engine
from sqlalchemy import pool

from alembic import context

# Make `app.*` importable when alembic is invoked from backend/ (matches
# prepend_sys_path = . in alembic.ini) and pull in the same DATABASE_URL the
# app itself uses — no credential is duplicated in alembic.ini.
from app.core.config import settings
from app.db.session import Base
from app.models import device as _device_models  # noqa: F401 — registers tables with Base
from app.models import auth as _auth_models        # noqa: F401 — registers tables with Base
from app.models import evaluation as _evaluation_models  # noqa: F401 — registers tables with Base

# this is the Alembic Config object, which provides
# access to the values within the .ini file in use.
config = context.config

# NOTE: deliberately NOT routed through config.set_main_option()/get_main_option()
# — those go through configparser's string interpolation, which chokes on the
# literal '%' in a URL-encoded password (e.g. '%40'). DATABASE_URL is used
# directly instead, both here and in run_migrations_online() below.
DB_URL = settings.DATABASE_URL

# Interpret the config file for Python logging.
# This line sets up loggers basically.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# add your model's MetaData object here
# for 'autogenerate' support
target_metadata = Base.metadata

# other values from the config, defined by the needs of env.py,
# can be acquired:
# my_important_option = config.get_main_option("my_important_option")
# ... etc.


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode.

    This configures the context with just a URL
    and not an Engine, though an Engine is acceptable
    here as well.  By skipping the Engine creation
    we don't even need a DBAPI to be available.

    Calls to context.execute() here emit the given string to the
    script output.

    """
    context.configure(
        url=DB_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode.

    In this scenario we need to create an Engine
    and associate a connection with the context.

    """
    connectable = create_engine(DB_URL, poolclass=pool.NullPool)

    with connectable.connect() as connection:
        context.configure(
            connection=connection, target_metadata=target_metadata
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
