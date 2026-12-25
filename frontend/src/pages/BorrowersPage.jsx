import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import Pagination from "../components/Pagination";
import StatusBadge from "../components/StatusBadge";
import useFetch from "../hooks/useFetch";
import { formatDate } from "../utils/format";

const PAGE_SIZE = 20;

const TABS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
];

function BorrowersPage() {
  // Filters live in the address: /borrowers?kyc=pending&q=rutendo&page=2
  const [searchParams, setSearchParams] = useSearchParams();
  const kyc = searchParams.get("kyc") || "";
  const q = searchParams.get("q") || "";
  const page = Number(searchParams.get("page") || "1");

  // What's typed in the search box (only applied when you press Search)
  const [searchText, setSearchText] = useState(q);

  const skip = (page - 1) * PAGE_SIZE;
  let path = `/borrowers?skip=${skip}&limit=${PAGE_SIZE}`;
  if (kyc) path += `&kyc_status=${kyc}`;
  // encodeURIComponent: makes text safe to put in an address (spaces, symbols)
  if (q) path += `&search=${encodeURIComponent(q)}`;

  const { data, error, loading } = useFetch(path);

  // Change the filters in the address (which reloads the list)
  function goTo({ newKyc = kyc, newQ = q, newPage = 1 }) {
    const params = {};
    if (newKyc) params.kyc = newKyc;
    if (newQ) params.q = newQ;
    if (newPage > 1) params.page = String(newPage);
    setSearchParams(params);
  }

  function handleSearch(event) {
    event.preventDefault();
    goTo({ newQ: searchText.trim() });
  }

  function clearSearch() {
    setSearchText("");
    goTo({ newQ: "" });
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-navy-950">Borrowers</h1>

      {/* ===== Search ===== */}
      <form onSubmit={handleSearch} className="flex flex-wrap gap-2 mb-4 max-w-xl">
        <input
          type="search"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search name, national ID, phone or email..."
          className="flex-1 min-w-56 px-3.5 py-2.5 text-base text-navy-950 bg-white border-[1.5px] border-slate-300 rounded-xl outline-none transition focus:border-violet-600 focus:ring-4 focus:ring-violet-600/15"
        />
        <button
          type="submit"
          className="px-4 py-2.5 text-sm font-semibold text-white rounded-xl cursor-pointer bg-linear-to-br from-navy-700 to-violet-600"
        >
          Search
        </button>
        {q && (
          <button
            type="button"
            onClick={clearSearch}
            className="px-4 py-2.5 text-sm font-semibold text-slate-600 bg-white border-[1.5px] border-slate-300 rounded-xl cursor-pointer hover:bg-slate-50"
          >
            Clear
          </button>
        )}
      </form>

      {/* ===== Filter tabs ===== */}
      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((tab) => {
          const isActive = tab.value === kyc;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => goTo({ newKyc: tab.value })}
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
          <p className="m-6 px-4 py-3 text-red-800 bg-red-50 border-l-4 border-red-500 rounded-lg">{error}</p>
        )}

        {data && data.items.length === 0 && (
          <p className="p-6 text-slate-500">
            {q ? `No borrowers match "${q}".` : kyc ? `No borrowers with KYC status "${kyc}".` : "No borrowers yet."}
          </p>
        )}

        {data && data.items.length > 0 && (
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
                {data.items.map((b) => (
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
                      <Link to={`/borrowers/${b.id}`} className="text-sm font-semibold text-violet-700 hover:underline">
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

      {data && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={data.total_count}
          shownCount={data.items.length}
          onPageChange={(newPage) => goTo({ newPage })}
        />
      )}
    </div>
  );
}

export default BorrowersPage;