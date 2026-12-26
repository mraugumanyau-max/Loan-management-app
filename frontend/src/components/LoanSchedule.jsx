import useFetch from "../hooks/useFetch";
import { formatDate, formatMoney } from "../utils/format";

const STATUS_STYLES = {
  paid: { label: "Paid", className: "bg-emerald-100 text-emerald-800" },
  upcoming: { label: "Upcoming", className: "bg-slate-100 text-slate-700" },
  grace: { label: "Due", className: "bg-amber-100 text-amber-800" },
  overdue: { label: "Overdue", className: "bg-red-100 text-red-800" },
};

// path: borrower -> /me/loans/5/schedule    staff -> /loans/5/schedule
function LoanSchedule({ path }) {
  const { data, error, loading } = useFetch(path);

  if (loading) return <p className="mb-6 text-slate-500">Loading repayment schedule...</p>;
  if (error) return <p className="mb-6 text-red-700">{error}</p>;

  const s = data;
  const isClosed = s.status === "closed";
  const feePercent = Number(s.late_fee_percent);
  const hasFees = Number(s.total_late_fees) > 0;

  // ===== Banner: how is this loan doing? =====
  let banner;
  if (isClosed) {
    banner = { box: "bg-emerald-50 border-emerald-300", title: "Fully repaid 🎉", text: "Everything on this loan has been paid." };
  } else if (s.is_overdue) {
    const feeText = Number(s.late_fees_outstanding) > 0
      ? ` This includes ${formatMoney(s.late_fees_outstanding)} in late fees.`
      : "";
    banner = {
      box: "bg-red-50 border-red-300",
      title: `Overdue by ${s.days_past_due} ${s.days_past_due === 1 ? "day" : "days"}`,
      text: `Behind by ${formatMoney(s.arrears)}.${feeText} Please pay as soon as possible.`,
    };
  } else if (Number(s.arrears) > 0) {
    banner = {
      box: "bg-amber-50 border-amber-300",
      title: "Payment due",
      text: feePercent > 0
        ? `${formatMoney(s.arrears)} is due now. Pay within ${s.grace_days} days of the due date to avoid a ${feePercent}% late fee.`
        : `${formatMoney(s.arrears)} is due now. Please pay within ${s.grace_days} days of the due date.`,
    };
  } else {
    banner = { box: "bg-emerald-50 border-emerald-300", title: "Up to date ✓", text: "All payments due so far have been made." };
  }

  return (
    <section className="mb-6 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm">
      <h2 className="mb-4 text-lg font-semibold text-navy-950">Repayment schedule</h2>

      <div className={`mb-4 p-4 border rounded-xl ${banner.box}`}>
        <p className="font-semibold text-navy-950">{banner.title}</p>
        <p className="text-sm text-slate-700">{banner.text}</p>
      </div>

      {/* Totals */}
      <div className="grid grid-cols-2 gap-3 mb-4 sm:grid-cols-4">
        <Total label="Loan total" value={s.total_repayable} />
        <Total label="Late fees" value={s.total_late_fees} highlight={hasFees} />
        <Total label="Paid" value={s.total_paid} />
        <Total label="Balance" value={s.balance} strong />
      </div>

      {!isClosed && s.next_due_date && (
        <p className="mb-4 text-slate-700">
          Next payment:{" "}
          <span className="font-semibold text-navy-950">{formatMoney(s.next_due_amount)}</span> due on{" "}
          <span className="font-semibold text-navy-950">{formatDate(s.next_due_date)}</span>
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="text-sm text-slate-500 border-b border-slate-200">
              <th className="py-2 pr-4 font-medium">#</th>
              <th className="py-2 pr-4 font-medium">Due date</th>
              <th className="py-2 pr-4 font-medium">Amount due</th>
              <th className="py-2 pr-4 font-medium">Paid</th>
              <th className="py-2 pr-4 font-medium">Still owed</th>
              <th className="py-2 pr-4 font-medium">Late fee</th>
              <th className="py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {s.installments.map((i) => {
              const style = STATUS_STYLES[i.status];
              const partlyPaid = Number(i.amount_paid) > 0 && Number(i.outstanding) > 0;
              const fee = Number(i.late_fee);
              const feeOwed = Number(i.late_fee_outstanding);
              return (
                <tr key={i.number} className="border-b border-slate-100 last:border-0">
                  <td className="py-2.5 pr-4 text-slate-500">{i.number}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">{formatDate(i.due_date)}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">{formatMoney(i.amount_due)}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">{formatMoney(i.amount_paid)}</td>
                  <td className="py-2.5 pr-4 font-semibold text-navy-950 whitespace-nowrap">{formatMoney(i.outstanding)}</td>
                  <td className="py-2.5 pr-4 whitespace-nowrap">
                    {fee === 0 ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <span className={feeOwed > 0 ? "font-semibold text-red-700" : "text-slate-600"}>
                        {formatMoney(i.late_fee)}
                        <span className="ml-1 text-xs font-normal text-slate-500">
                          {feeOwed > 0 ? `(${formatMoney(i.late_fee_outstanding)} unpaid)` : "(paid)"}
                        </span>
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 whitespace-nowrap">
                    <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${style.className}`}>
                      {style.label}
                    </span>
                    {partlyPaid && <span className="ml-2 text-xs text-slate-500">part-paid</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        Payments go to the oldest amount owed first.{" "}
        {feePercent > 0
          ? `If an installment is not fully paid within ${s.grace_days} days of its due date, a one-time late fee of ${feePercent}% of that installment is added.`
          : `A payment counts as overdue ${s.grace_days} days after its due date. No late fees apply to this loan.`}
      </p>
    </section>
  );
}

function Total({ label, value, strong = false, highlight = false }) {
  return (
    <div className="p-3 rounded-xl bg-slate-50">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`${strong ? "text-lg font-bold" : "font-semibold"} ${highlight ? "text-red-700" : "text-navy-950"}`}>
        {formatMoney(value)}
      </p>
    </div>
  );
}

export default LoanSchedule;