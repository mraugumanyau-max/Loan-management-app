import { formatDate } from "../utils/format";

// Turns the agreement text into a tidy document:
// "LOAN AGREEMENT" → big title, "1. THE LOAN" → section heading, other lines → paragraphs
function AgreementDocument({ agreement }) {
  const lines = agreement.terms_text.split("\n");

  return (
    <article id="printable" className="p-8 bg-white border border-slate-200 rounded-2xl shadow-sm">
      {lines.map((line, index) => {
        if (line.trim() === "") return <div key={index} className="h-3" />;
        if (index === 0) {
          return (
            <h2 key={index} className="mb-4 text-2xl font-bold text-center text-navy-950 tracking-wide">
              {line}
            </h2>
          );
        }
        if (/^\d+\.\s/.test(line)) {
          return (
            <h3 key={index} className="mt-2 mb-1 font-bold text-navy-950">
              {line}
            </h3>
          );
        }
        return (
          <p key={index} className="leading-relaxed text-slate-800">
            {line}
          </p>
        );
      })}

      {agreement.is_accepted ? (
        <div className="mt-8 p-4 text-sm text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-xl">
          ✓ Accepted on <span className="font-semibold">{formatDate(agreement.accepted_at)}</span>{" "}
          {agreement.method === "online"
            ? "online by the borrower."
            : `by signature in the office (recorded by staff #${agreement.accepted_by_id}).`}
        </div>
      ) : (
        // Signature lines for the printed copy
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 mt-12 text-sm text-slate-600">
          <div>
            <div className="h-10 border-b border-slate-400" />
            <p className="mt-1">Borrower signature and date</p>
          </div>
          <div>
            <div className="h-10 border-b border-slate-400" />
            <p className="mt-1">For the lender: name, signature and date</p>
          </div>
        </div>
      )}
    </article>
  );
}

export default AgreementDocument;