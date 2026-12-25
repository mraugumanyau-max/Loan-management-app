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
import StaffPage from "./pages/StaffPage";

// Roles that count as "staff"
const STAFF = ["admin", "officer"];

// The "/" address: send each person to their own starting page
function HomeRedirect() {
  const { user } = useAuth();
  const home = user.role === "borrower" ? "/my-loans" : "/dashboard";
  return <Navigate to={home} replace />;
}

function App() {
  const { token, saveToken } = useAuth();

  return (
    <Routes>
      {/* Public pages. If you're already logged in, go home instead. */}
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
            <Route path="/loan-products" element={<LoanProductsPage />} />
          </Route>

          {/* 🔑 Admins only */}
          <Route element={<ProtectedRoute roles={["admin"]} />}>
            <Route path="/staff" element={<StaffPage />} />
          </Route>
        </Route>
      </Route>

      {/* Any address we don't know → back to the start */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;