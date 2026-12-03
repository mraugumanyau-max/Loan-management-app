from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import LoanProduct
from app.schemas.loan_product import (
    LoanProductCreate,
    LoanProductRead,
    LoanProductUpdate,
)
from app.security.dependencies import require_admin, require_staff

# 🔒 Staff only for now (we may open the product list to borrowers later)
router = APIRouter(
    prefix="/loan-products",
    tags=["Loan products"],
    dependencies=[Depends(require_staff)],
)


def get_product_or_404(db: Session, product_id: int) -> LoanProduct:
    product = db.get(LoanProduct, product_id)
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Loan product not found",
        )
    return product


def ensure_name_is_free(db: Session, name: str) -> None:
    existing = db.scalar(select(LoanProduct).where(LoanProduct.name == name))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A loan product with this name already exists",
        )


# 🔒 Admin only
@router.post(
    "",
    response_model=LoanProductRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin)],
)
def create_product(data: LoanProductCreate, db: Session = Depends(get_db)):
    ensure_name_is_free(db, data.name)

    product = LoanProduct(**data.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.get("", response_model=list[LoanProductRead])
def list_products(
    active_only: bool = Query(default=True),
    db: Session = Depends(get_db),
):
    query = select(LoanProduct).order_by(LoanProduct.id)
    if active_only:
        query = query.where(LoanProduct.is_active.is_(True))
    return db.scalars(query).all()


@router.get("/{product_id}", response_model=LoanProductRead)
def get_product(product_id: int, db: Session = Depends(get_db)):
    return get_product_or_404(db, product_id)


# 🔒 Admin only. There is no DELETE: set is_active to false instead.
@router.patch(
    "/{product_id}",
    response_model=LoanProductRead,
    dependencies=[Depends(require_admin)],
)
def update_product(
    product_id: int, data: LoanProductUpdate, db: Session = Depends(get_db)
):
    product = get_product_or_404(db, product_id)
    changes = data.model_dump(exclude_unset=True)

    new_name = changes.get("name")
    if new_name and new_name != product.name:
        ensure_name_is_free(db, new_name)

    new_min = changes.get("min_amount", product.min_amount)
    new_max = changes.get("max_amount", product.max_amount)
    if new_min > new_max:
        raise HTTPException(
            status_code=422,
            detail="min_amount cannot be bigger than max_amount",
        )

    for field, value in changes.items():
        setattr(product, field, value)

    db.commit()
    db.refresh(product)
    return product