from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.v1 import (
    auth,
    borrowers,
    dashboard,
    loan_products,
    loans,
    me,
    repayments,
    users,
    agreements,
    password_reset,
)
from app.database import get_db

# A group of routes. main.py will plug this into the app.
api_router = APIRouter()

# Plug in each feature's routes
api_router.include_router(auth.router)
api_router.include_router(me.router)
api_router.include_router(users.router)
api_router.include_router(dashboard.router)
api_router.include_router(borrowers.router)
api_router.include_router(loan_products.router)
api_router.include_router(loans.router)
api_router.include_router(repayments.router)
api_router.include_router(agreements.router)
api_router.include_router(password_reset.router)


@api_router.get("/health")
def health_check():
    return {"status": "ok"}


@api_router.get("/health/db")
def db_health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"database": "ok"}