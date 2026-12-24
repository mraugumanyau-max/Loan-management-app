from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.config import settings

# Tables are created and changed by Alembic, not here.

app = FastAPI(title=settings.app_name, debug=settings.debug)

# CORS: allow our React app (and only our React app) to call this API from the browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url],  # never "*" in a real app
    allow_methods=["*"],  # GET, POST, PATCH, DELETE...
    allow_headers=["*"],  # including "Authorization" for our tokens
)


@app.get("/")
def home():
    return {"message": "Loan management API is running"}


app.include_router(api_router, prefix="/api/v1")