from fastapi import FastAPI

from app.api.router import api_router
from app.config import settings

# Tables are now created and changed by Alembic, not here.
# After changing a model:  alembic revision --autogenerate -m "..."  then  alembic upgrade head

app = FastAPI(title=settings.app_name, debug=settings.debug)


@app.get("/")
def home():
    return {"message": "Loan management API is running"}


app.include_router(api_router, prefix="/api/v1")