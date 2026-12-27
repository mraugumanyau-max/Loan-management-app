import { Navigate, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import LoginPage from "./LoginPage";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";
import ApplyForLoanPage from "./pages/ApplyForLoanPage";
import BorrowerDetailPage from "./pages/BorrowerDetailPage";
import BorrowersPage from "./pages/BorrowersPage";
import DashboardPage from "./pages/DashboardPage";
import LoanDetailPage from "./pages/LoanDetailPage";
import LoanProductsPage from "./pages/LoanProductsPage";
import LoansPage from "./pages/LoansPage";
import MyLoanDetailPage from "./pages/MyLoanDetailPage";
import MyLoansPage from "./pages/MyLoansPage";
import MyProfilePage from "./pages/MyProfilePage";
import NewLoanPage from "./pages/NewLoanPage";
import RegisterPage from "./pages/RegisterPage";
import RepaymentsPage from "./pages/RepaymentsPage";
import OverdueLoansPage from "./pages/OverdueLoansPage";
import MyLoanAgreementPage from "./pages/MyLoanAgreementPage";
import LoanAgreementPage from "./pages/LoanAgreementPage";
import StaffPage from "./pages/StaffPage";

const STAFF = ["admin", "officer"];

function HomeRedirect() {
  const { user } = useAuth();
  const home = user.role === "borrower" ? "/my-loans" : "/dashboard";
  return <Navigate to={home} replace />;
}

function App() {
  const { token, saveToken } = useAuth();

  return (
    <Routes>
      <Route
        path="/login"
        element={token ? <Navigate to="/" replace /> : <LoginPage onLogin={saveToken} />}
      />
      <Route
        path="/register"
        element={token ? <Navigate to="/" replace /> : <RegisterPage onLogin={saveToken} />}
      />

      {/* 🔒 Everything below needs a login */}
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<HomeRedirect />} />

        <Route element={<Layout />}>
          {/* 👤 Borrowers only */}
          <Route element={<ProtectedRoute roles={["borrower"]} />}>
            <Route path="/my-profile" element={<MyProfilePage />} />
            <Route path="/my-loans" element={<MyLoansPage />} />
            <Route path="/my-loans/:loanId" element={<MyLoanDetailPage />} />
            <Route path="/my-loans/:loanId/agreement" element={<MyLoanAgreementPage />} />
            <Route path="/apply" element={<ApplyForLoanPage />} />
          </Route>

          {/* 🧑‍💼 Staff only (officers and admins) */}
          <Route element={<ProtectedRoute roles={STAFF} />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/borrowers" element={<BorrowersPage />} />
            <Route path="/borrowers/:borrowerId" element={<BorrowerDetailPage />} />
            <Route path="/loans" element={<LoansPage />} />
            <Route path="/loans/new" element={<NewLoanPage />} />
            <Route path="/loans/:loanId" element={<LoanDetailPage />} />
            <Route path="/loans/:loanId/agreement" element={<LoanAgreementPage />} />
            <Route path="/repayments" element={<RepaymentsPage />} />
            <Route path="/overdue" element={<OverdueLoansPage />} />
            <Route path="/loan-products" element={<LoanProductsPage />} />
          </Route>

          {/* 🔑 Admins only */}
          <Route element={<ProtectedRoute roles={["admin"]} />}>
            <Route path="/staff" element={<StaffPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;