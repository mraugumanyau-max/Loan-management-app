import { Link, useSearchParams } from "react-router";
import Pagination from "../components/Pagination";
import StatusBadge from "../components/StatusBadge";
import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney } from "../utils/format";

const PAGE_SIZE = 20;

const TABS = [
  { value: "", label: "All", hint: "Every loan in the system, newest first." },
  { value: "pending", label: "Pending", hint: "Waiting for an admin to approve or reject." },
  { value: "approved", label: "Approved", hint: "Approved and waiting to be paid out at the office." },
  { value: "active", label: "Active", hint: "Paid out and being repaid." },
  { value: "closed", label: "Closed", hint: "Fully repaid." },
  { value: "rejected", label: "Rejected", hint: "Applications that were not approved." },
];

function LoansPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get("status") || "";
  const page = Number(searchParams.get("page") || "1");

  const skip = (page - 1) * PAGE_SIZE;
  let path = `/loans?skip=${skip}&limit=${PAGE_SIZE}`;
  if (status) path += `&status=${status}`;

  const loans = useFetch(path);
  const products = useFetch("/loan-products?active_only=false"); // for product names

  function goTo(newStatus, newPage) {
    const params = {};
    if (newStatus) params.status = newStatus;
    if (newPage > 1) params.page = String(newPage);
    setSearchParams(params);
  }

  const productNames = {};
  for (const p of products.data || []) {
    productNames[p.id] = p.name;
  }

  const currentTab = TABS.find((tab) => tab.value === status) || TABS[0];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-navy-950">Loans</h1>
        <Link
          to="/loans/new"
          className="inline-block px-5 py-2.5 font-semibold text-white rounded-xl bg-linear-to-br from-navy-700 to-violet-600 shadow-md shadow-violet-900/20 transition hover:-translate-y-px hover:shadow-lg"
        >
          + New loan
        </Link>
      </div>

      <div className="flex flex-wrap gap-2 mb-2">
        {TABS.map((tab) => {
          const isActive = tab.value === status;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => goTo(tab.value, 1)}
              className={`px-4 py-2 text-sm font-semibold rounded-full cursor-pointer transition ${
                isActive
                  ? "text-white bg-violet-600"
                  : "text-slate-600 bg-white border border-slate-300 hover:border-violet-300 hover:text-violet-700"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <p className="mb-6 text-sm text-slate-500">{currentTab.hint}</p>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm">
        {loans.loading && <p className="p-6 text-slate-500">Loading loans...</p>}

        {loans.error && (
          <p className="m-6 px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{loans.error}</p>
        )}

        {loans.data && loans.data.items.length === 0 && (
          <p className="p-6 text-slate-500">{status ? `No ${status} loans.` : "No loans yet."}</p>
        )}

        {loans.data && loans.data.items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3 font-medium">Loan</th>
                  <th className="px-5 py-3 font-medium">Borrower</th>
                  <th className="px-5 py-3 font-medium">Product</th>
                  <th className="px-5 py-3 font-medium">Amount</th>
                  <th className="px-5 py-3 font-medium">Total to repay</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Applied</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {loans.data.items.map((loan) => (
                  <tr key={loan.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-navy-950">#{loan.id}</td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      <Link to={`/borrowers/${loan.borrower_id}`} className="hover:text-violet-700 hover:underline">
                        {loan.borrower_name}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      {productNames[loan.loan_product_id] || `Product #${loan.loan_product_id}`}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">{formatMoney(loan.principal)}</td>
                    <td className="px-5 py-3 whitespace-nowrap">{formatMoney(loan.total_repayable)}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={loan.status} />
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">{formatDate(loan.created_at)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link to={`/loans/${loan.id}`} className="text-sm font-semibold text-violet-700 hover:underline">
                        View →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {loans.data && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={loans.data.total_count}
          shownCount={loans.data.items.length}
          onPageChange={(newPage) => goTo(status, newPage)}
        />
      )}
    </div>
  );
}

export default LoansPage;