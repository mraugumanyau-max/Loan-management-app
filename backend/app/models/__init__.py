# Import every model here so SQLAlchemy knows about all the tables
from app.models.auth_event import AuthEvent
from app.models.borrower import Borrower
from app.models.loan import Loan
from app.models.loan_product import LoanProduct
from app.models.repayment import Repayment
from app.models.user import User

__all__ = ["AuthEvent", "Borrower", "Loan", "LoanProduct", "Repayment", "User"]