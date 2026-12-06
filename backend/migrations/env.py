from pathlib import Path

from alembic import context
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

from mysql_store import connect
from schema import metadata

load_dotenv(Path(__file__).resolve().parents[1] / ".env")
engine = create_engine("mysql+pymysql://", creator=connect, poolclass=NullPool)
with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=metadata)
    with context.begin_transaction():
        context.run_migrations()

