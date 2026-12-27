"""A throw-away database for tests: SQLite in memory (RAM), never the real loan.db."""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# "sqlite://" with no file name = in memory.
# StaticPool = every connection shares that same in-memory database.
engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

TestingSessionLocal = sessionmaker(bind=engine, autoflush=False)