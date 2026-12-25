// A coloured "pill" for any status: KYC (pending, verified, rejected)
// and loans (pending, approved, active, closed, rejected)
const COLOURS = {
  pending: "bg-amber-100 text-amber-800",
  verified: "bg-emerald-100 text-emerald-800",
  approved: "bg-sky-100 text-sky-800",
  active: "bg-violet-100 text-violet-800",
  closed: "bg-slate-200 text-slate-700",
  rejected: "bg-red-100 text-red-800",
};

function StatusBadge({ status }) {
  // Unknown status → grey
  const colour = COLOURS[status] || "bg-slate-100 text-slate-700";

  return (
    <span className={`inline-block px-2.5 py-0.5 text-xs font-semibold capitalize rounded-full ${colour}`}>
      {status}
    </span>
  );
}

export default StatusBadge;