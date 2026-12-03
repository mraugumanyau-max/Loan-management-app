from fastapi import FastAPI

from app import models  # noqa: F401  (loads all models so their tables get created)
from app.api.router import api_router
from app.config import settings
from app.database import Base, engine

# Create any tables that don't exist yet
Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.app_name, debug=settings.debug)


@app.get("/")
def home():
    return {"message": "Loan management API is running"}


app.include_router(api_router, prefix="/api/v1")