from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

# SQLite needs this extra option to work with FastAPI.
# Other databases (like PostgreSQL) don't, so we only add it for SQLite.
connect_args = {}
if settings.database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

# The engine is the app's connection to the database
engine = create_engine(settings.database_url, connect_args=connect_args)

# A factory that creates a new session (a "conversation" with the database)
SessionLocal = sessionmaker(bind=engine, autoflush=False)


def get_db():
    # Open a session for one request...
    db = SessionLocal()
    try:
        yield db  # ...hand it to the route...
    finally:
        db.close()  # ...and always close it afterwards, even if there was an error


# Every model (table) will inherit from this class.
# It keeps a list of all our tables so SQLAlchemy can create them.
class Base(DeclarativeBase):
    pass