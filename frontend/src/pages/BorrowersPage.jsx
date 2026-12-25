import { Link, useSearchParams } from "react-router";
import StatusBadge from "../components/StatusBadge";
import useFetch from "../hooks/useFetch";
import { formatDate } from "../utils/format";

const PAGE_SIZE = 20;

// The filter tabs. value "" means "no filter" (all borrowers).
const TABS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
];

const smallButton =
  "px-4 py-2 text-sm font-semibold text-violet-700 bg-white border-[1.5px] border-slate-300 " +
  "rounded-xl cursor-pointer hover:bg-violet-50 hover:border-violet-300 " +
  "disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:border-slate-300";

function BorrowersPage() {
  // The filter and page live in the address bar: /borrowers?kyc=pending&page=2
  const [searchParams, setSearchParams] = useSearchParams();
  const kyc = searchParams.get("kyc") || "";
  const page = Number(searchParams.get("page") || "1");

  // Build the API address, e.g. /borrowers?skip=20&limit=20&kyc_status=pending
  const skip = (page - 1) * PAGE_SIZE;
  let path = `/borrowers?skip=${skip}&limit=${PAGE_SIZE}`;
  if (kyc) path += `&kyc_status=${kyc}`;

  const { data: borrowers, error, loading } = useFetch(path);

  // Change the address (which makes the page load the new list)
  function goTo(newKyc, newPage) {
    const params = {};
    if (newKyc) params.kyc = newKyc;
    if (newPage > 1) params.page = String(newPage);
    setSearchParams(params);
  }

  // If we got a FULL page, there may be more after it
  const hasNextPage = borrowers && borrowers.length === PAGE_SIZE;

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">Borrowers</h1>

      {/* ===== Filter tabs ===== */}
      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((tab) => {
          const isActive = tab.value === kyc;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => goTo(tab.value, 1)} // a new filter always starts at page 1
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

      {/* ===== Table ===== */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm">
        {loading && <p className="p-6 text-slate-500">Loading borrowers...</p>}

        {error && (
          <p className="m-6 px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">
            {error}
          </p>
        )}

        {borrowers && borrowers.length === 0 && (
          <p className="p-6 text-slate-500">
            {kyc ? `No borrowers with KYC status "${kyc}".` : "No borrowers yet."}
          </p>
        )}

        {borrowers && borrowers.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-sm text-slate-500 border-b border-slate-200">
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">National ID</th>
                  <th className="px-5 py-3 font-medium">Phone</th>
                  <th className="px-5 py-3 font-medium">Employer</th>
                  <th className="px-5 py-3 font-medium">KYC</th>
                  <th className="px-5 py-3 font-medium">Joined</th>
                  <th className="px-5 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {borrowers.map((b) => (
                  <tr key={b.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-5 py-3 font-semibold text-navy-950 whitespace-nowrap">
                      {b.first_name} {b.surname}
                    </td>
                    <td className="px-5 py-3 font-mono text-sm whitespace-nowrap">{b.national_id}</td>
                    <td className="px-5 py-3 whitespace-nowrap">{b.phone}</td>
                    <td className="px-5 py-3">{b.employer}</td>
                    <td className="px-5 py-3">
                      <StatusBadge status={b.kyc_status} />
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">{formatDate(b.created_at)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        to={`/borrowers/${b.id}`}
                        className="text-sm font-semibold text-violet-700 hover:underline"
                      >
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

      {/* ===== Previous / Next ===== */}
      <div className="flex items-center justify-between mt-4">
        <button
          type="button"
          onClick={() => goTo(kyc, page - 1)}
          disabled={page === 1}
          className={smallButton}
        >
          ← Previous
        </button>
        <span className="text-sm text-slate-500">Page {page}</span>
        <button
          type="button"
          onClick={() => goTo(kyc, page + 1)}
          disabled={!hasNextPage}
          className={smallButton}
        >
          Next →
        </button>
      </div>
    </div>
  );
}

export default BorrowersPage;